import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  BookingStatus,
  LedgerEntryType,
  PaymentStatus,
  PayoutStatus,
  UserRole,
} from '@prisma/client';
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { CreatePaymentOrderDto, RefundBookingDto } from './dto/payments.dto';

interface RazorpayWebhookPayload {
  event: string;
  payload?: {
    payment?: {
      entity?: {
        id: string;
        order_id: string;
        amount: number;
      };
    };
  };
}

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  async createOrder(userId: string, dto: CreatePaymentOrderDto) {
    const booking = await this.prisma.booking.findUnique({
      where: { id: dto.bookingId },
      include: {
        customer: { select: { userId: true } },
        provider: { select: { id: true, razorpayAccountId: true } },
      },
    });

    if (!booking) {
      throw new NotFoundException('Booking not found');
    }

    if (booking.customer.userId !== userId) {
      throw new ForbiddenException('You do not own this booking');
    }

    if (booking.status !== BookingStatus.PROVIDER_ACCEPTED) {
      throw new BadRequestException(
        `Booking must be PROVIDER_ACCEPTED before payment (current: ${booking.status})`,
      );
    }

    const keyId = this.config.get<string>('RAZORPAY_KEY_ID');
    const keySecret = this.config.get<string>('RAZORPAY_KEY_SECRET');

    let razorpayOrderId: string;
    let mode: 'razorpay' | 'mock' = 'mock';

    if (keyId && keySecret) {
      // Live Razorpay Route order creation with settlement hold
      const auth = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
      const body: Record<string, unknown> = {
        amount: booking.totalAmountPaise,
        currency: 'INR',
        receipt: booking.id,
      };

      if (booking.provider.razorpayAccountId) {
        body.transfers = [
          {
            account: booking.provider.razorpayAccountId,
            amount: booking.providerEarningPaise,
            currency: 'INR',
            on_hold: 1,
          },
        ];
      }

      const res = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          Authorization: `Basic ${auth}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        const text = await res.text();
        throw new BadRequestException(`Razorpay order failed: ${text}`);
      }

      const data = (await res.json()) as { id: string };
      razorpayOrderId = data.id;
      mode = 'razorpay';
    } else {
      razorpayOrderId = `order_mock_${randomBytes(6).toString('hex')}`;
      this.logger.log(
        `Created mock Razorpay order ${razorpayOrderId} for booking ${booking.id}`,
      );
    }

    const payment = await this.prisma.payment.create({
      data: {
        bookingId: booking.id,
        razorpayOrderId,
        amountPaise: booking.totalAmountPaise,
        status: PaymentStatus.CREATED,
      },
    });

    return {
      paymentId: payment.id,
      razorpayOrderId: payment.razorpayOrderId,
      amountPaise: payment.amountPaise,
      currency: payment.currency,
      mode,
    };
  }

  async handleRazorpayWebhook(
    payload: RazorpayWebhookPayload,
    signature?: string,
  ) {
    const webhookSecret = this.config.get<string>('RAZORPAY_WEBHOOK_SECRET');

    if (webhookSecret) {
      if (!signature) {
        throw new UnauthorizedException('Missing x-razorpay-signature header');
      }
      const expected = createHmac('sha256', webhookSecret)
        .update(JSON.stringify(payload))
        .digest('hex');

      const bufA = Buffer.from(signature);
      const bufB = Buffer.from(expected);
      if (bufA.length !== bufB.length || !timingSafeEqual(bufA, bufB)) {
        throw new UnauthorizedException('Invalid webhook signature');
      }
    }

    if (payload.event === 'payment.captured') {
      const entity = payload.payload?.payment?.entity;
      if (!entity?.order_id || !entity?.id) {
        throw new BadRequestException('Invalid payment.captured payload');
      }

      return this.processPaymentCaptured(entity.order_id, entity.id);
    }

    return { status: 'ignored', event: payload.event };
  }

  private async processPaymentCaptured(
    razorpayOrderId: string,
    razorpayPaymentId: string,
  ) {
    const payment = await this.prisma.payment.findUnique({
      where: { razorpayOrderId },
      include: { booking: true },
    });

    if (!payment) {
      throw new NotFoundException(`Payment for order ${razorpayOrderId} not found`);
    }

    // Idempotency guard: duplicate webhook deliveries must not double-credit the ledger
    if (payment.status === PaymentStatus.CAPTURED) {
      return {
        status: 'already_processed',
        paymentId: payment.id,
        bookingId: payment.bookingId,
      };
    }

    const booking = payment.booking;

    return this.prisma.$transaction(async (tx) => {
      await tx.payment.update({
        where: { id: payment.id },
        data: {
          status: PaymentStatus.CAPTURED,
          razorpayPaymentId,
        },
      });

      if (booking.status === BookingStatus.PROVIDER_ACCEPTED) {
        await tx.booking.update({
          where: { id: booking.id },
          data: { status: BookingStatus.CONFIRMED },
        });

        await tx.bookingEvent.create({
          data: {
            bookingId: booking.id,
            fromStatus: BookingStatus.PROVIDER_ACCEPTED,
            toStatus: BookingStatus.CONFIRMED,
            reason: `Payment captured (${razorpayPaymentId})`,
          },
        });
      }

      // Double-entry style ledger records for full auditability
      await tx.ledgerEntry.createMany({
        data: [
          {
            bookingId: booking.id,
            entryType: LedgerEntryType.CUSTOMER_PAYMENT,
            amountPaise: booking.totalAmountPaise,
            description: 'Customer payment captured',
            referenceId: razorpayPaymentId,
          },
          {
            bookingId: booking.id,
            entryType: LedgerEntryType.COMMISSION,
            amountPaise: booking.commissionPaise,
            description: 'Platform commission retained',
            referenceId: razorpayPaymentId,
          },
          {
            bookingId: booking.id,
            entryType: LedgerEntryType.PROVIDER_EARNING,
            amountPaise: booking.providerEarningPaise,
            description: 'Provider share held until completion',
            referenceId: razorpayPaymentId,
          },
        ],
      });

      await tx.payout.create({
        data: {
          bookingId: booking.id,
          providerId: booking.providerId,
          amountPaise: booking.providerEarningPaise,
          status: PayoutStatus.ON_HOLD,
        },
      });

      return {
        status: 'processed',
        paymentId: payment.id,
        bookingId: booking.id,
        bookingStatus: BookingStatus.CONFIRMED,
      };
    });
  }

  async refundBooking(actorId: string, dto: RefundBookingDto) {
    const booking = await this.prisma.booking.findUnique({
      where: { id: dto.bookingId },
      include: {
        payments: { where: { status: PaymentStatus.CAPTURED }, take: 1 },
      },
    });

    if (!booking) {
      throw new NotFoundException('Booking not found');
    }

    const payment = booking.payments[0];
    if (!payment) {
      throw new BadRequestException('No captured payment found to refund');
    }

    const refundAmount = dto.amountPaise ?? payment.amountPaise;

    return this.prisma.$transaction(async (tx) => {
      await tx.payment.update({
        where: { id: payment.id },
        data: { status: PaymentStatus.REFUNDED },
      });

      await tx.booking.update({
        where: { id: booking.id },
        data: { status: BookingStatus.REFUNDED },
      });

      await tx.bookingEvent.create({
        data: {
          bookingId: booking.id,
          fromStatus: booking.status,
          toStatus: BookingStatus.REFUNDED,
          actorId,
          reason: dto.reason ?? 'Refund processed',
        },
      });

      await tx.payout.updateMany({
        where: { bookingId: booking.id, status: PayoutStatus.ON_HOLD },
        data: { status: PayoutStatus.REVERSED },
      });

      await tx.ledgerEntry.create({
        data: {
          bookingId: booking.id,
          entryType: LedgerEntryType.REFUND,
          amountPaise: -refundAmount,
          description: dto.reason ?? 'Customer refund issued',
          referenceId: payment.razorpayPaymentId ?? payment.razorpayOrderId,
        },
      });

      return {
        status: 'refunded',
        bookingId: booking.id,
        refundAmountPaise: refundAmount,
      };
    });
  }

  async getBookingLedger(bookingId: string, userId: string, role: UserRole) {
    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      include: {
        customer: { select: { userId: true } },
        provider: { select: { userId: true } },
        payments: true,
        payouts: true,
        ledgerEntries: { orderBy: { createdAt: 'asc' } },
      },
    });

    if (!booking) {
      throw new NotFoundException('Booking not found');
    }

    const canView =
      booking.customer.userId === userId ||
      booking.provider.userId === userId ||
      role === UserRole.ADMIN ||
      role === UserRole.SUPPORT;

    if (!canView) {
      throw new ForbiddenException('You do not have access to this ledger');
    }

    return {
      bookingId: booking.id,
      status: booking.status,
      payments: booking.payments,
      payouts: booking.payouts,
      ledgerEntries: booking.ledgerEntries,
    };
  }

  async settleBooking(bookingId: string, actorId: string) {
    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      include: { payouts: true },
    });

    if (!booking) {
      throw new NotFoundException('Booking not found');
    }

    if (booking.status !== BookingStatus.COMPLETED) {
      throw new BadRequestException(
        `Only COMPLETED bookings can be settled (current: ${booking.status})`,
      );
    }

    return this.prisma.$transaction(async (tx) => {
      await tx.booking.update({
        where: { id: booking.id },
        data: { status: BookingStatus.SETTLED },
      });

      await tx.bookingEvent.create({
        data: {
          bookingId: booking.id,
          fromStatus: BookingStatus.COMPLETED,
          toStatus: BookingStatus.SETTLED,
          actorId,
          reason: 'Provider payout settled',
        },
      });

      const settledAt = new Date();
      await tx.payout.updateMany({
        where: { bookingId: booking.id, status: PayoutStatus.ON_HOLD },
        data: { status: PayoutStatus.SETTLED, settledAt },
      });

      await tx.ledgerEntry.create({
        data: {
          bookingId: booking.id,
          entryType: LedgerEntryType.PAYOUT,
          amountPaise: -booking.providerEarningPaise,
          description: 'Provider payout released from hold',
        },
      });

      return {
        status: 'settled',
        bookingId: booking.id,
        settledAmountPaise: booking.providerEarningPaise,
        settledAt,
      };
    });
  }

  async runDailyReconciliation() {
    const capturedPayments = await this.prisma.payment.findMany({
      where: { status: PaymentStatus.CAPTURED },
      include: {
        booking: {
          include: {
            ledgerEntries: true,
            payouts: true,
          },
        },
      },
    });

    const mismatches: Array<{
      bookingId: string;
      razorpayOrderId: string;
      reason: string;
    }> = [];

    for (const p of capturedPayments) {
      const entries = p.booking.ledgerEntries;
      const customerSum = entries
        .filter((e) => e.entryType === LedgerEntryType.CUSTOMER_PAYMENT)
        .reduce((acc, e) => acc + e.amountPaise, 0);
      const commissionSum = entries
        .filter((e) => e.entryType === LedgerEntryType.COMMISSION)
        .reduce((acc, e) => acc + e.amountPaise, 0);
      const earningSum = entries
        .filter((e) => e.entryType === LedgerEntryType.PROVIDER_EARNING)
        .reduce((acc, e) => acc + e.amountPaise, 0);

      if (customerSum !== p.amountPaise) {
        mismatches.push({
          bookingId: p.bookingId,
          razorpayOrderId: p.razorpayOrderId,
          reason: `Payment (${p.amountPaise}) != Ledger CUSTOMER_PAYMENT (${customerSum})`,
        });
      } else if (commissionSum + earningSum !== customerSum) {
        mismatches.push({
          bookingId: p.bookingId,
          razorpayOrderId: p.razorpayOrderId,
          reason: `Split mismatch: commission (${commissionSum}) + earning (${earningSum}) != ${customerSum}`,
        });
      }
    }

    return {
      runAt: new Date().toISOString(),
      checkedPayments: capturedPayments.length,
      matchedCount: capturedPayments.length - mismatches.length,
      mismatchCount: mismatches.length,
      mismatches,
    };
  }
}
