import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { BookingStatus, UserRole, VerificationStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { GrowthService } from '../growth/growth.service';
import { NotificationsService } from '../notifications/notifications.service';
import { assertCanTransition } from './booking-state-machine';
import { CreateBookingDto, TransitionBookingDto } from './dto/bookings.dto';

const DEFAULT_COMMISSION_PCT = 15;

@Injectable()
export class BookingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly growthService: GrowthService,
  ) {}

  async createBooking(userId: string, dto: CreateBookingDto) {
    const customer = await this.prisma.customerProfile.findUnique({
      where: { userId },
    });
    if (!customer) {
      throw new NotFoundException('Customer profile not found');
    }

    const address = await this.prisma.address.findFirst({
      where: { id: dto.addressId, customerId: customer.id },
    });
    if (!address) {
      throw new BadRequestException('Address not found for this customer');
    }

    const providerService = await this.prisma.providerService.findUnique({
      where: {
        providerId_serviceId: {
          providerId: dto.providerId,
          serviceId: dto.serviceId,
        },
      },
      include: {
        provider: true,
        service: true,
      },
    });

    if (!providerService || !providerService.isAvailable) {
      throw new BadRequestException(
        'Selected provider does not offer this service',
      );
    }

    if (
      providerService.provider.verificationStatus !==
      VerificationStatus.VERIFIED
    ) {
      throw new BadRequestException('Provider is not verified yet');
    }

    const scheduledDate = new Date(dto.scheduledAt);
    if (scheduledDate <= new Date()) {
      throw new BadRequestException('scheduledAt must be in the future');
    }

    const activeSubscription = await this.prisma.subscription.findFirst({
      where: {
        providerId: dto.providerId,
        isActive: true,
        endsAt: { gt: new Date() },
      },
      orderBy: { createdAt: 'desc' },
    });

    const commissionRule = await this.prisma.commissionRule.findFirst({
      where: { categoryId: providerService.service.categoryId },
      orderBy: { effectiveFrom: 'desc' },
    });

    const commissionPct =
      activeSubscription?.commissionPct ??
      commissionRule?.percentage ??
      DEFAULT_COMMISSION_PCT;

    const baseAmountPaise = providerService.pricePaise;
    let discountPaise = 0;
    let appliedPromoCode: string | null = null;

    if (dto.promoCode) {
      const promoResult = await this.growthService.validatePromoCode({
        code: dto.promoCode,
        baseAmountPaise,
      });
      discountPaise = promoResult.discountPaise;
      appliedPromoCode = promoResult.code;
    }

    const commissionPaise = Math.round((baseAmountPaise * commissionPct) / 100);
    const providerEarningPaise = baseAmountPaise - commissionPaise;
    const totalAmountPaise = Math.max(0, baseAmountPaise - discountPaise);

    return this.prisma.$transaction(async (tx) => {
      if (appliedPromoCode) {
        await tx.promoCode.update({
          where: { code: appliedPromoCode },
          data: { usedCount: { increment: 1 } },
        });
      }

      const booking = await tx.booking.create({
        data: {
          customerId: customer.id,
          providerId: dto.providerId,
          serviceId: dto.serviceId,
          addressId: dto.addressId,
          scheduledAt: scheduledDate,
          status: BookingStatus.REQUESTED,
          baseAmountPaise,
          discountPaise,
          promoCode: appliedPromoCode,
          commissionPaise,
          providerEarningPaise,
          totalAmountPaise,
          notes: dto.notes,
        },
      });

      await tx.bookingEvent.create({
        data: {
          bookingId: booking.id,
          fromStatus: null,
          toStatus: BookingStatus.REQUESTED,
          actorId: userId,
          reason: 'Booking created by customer',
        },
      });

      const created = await tx.booking.findUnique({
        where: { id: booking.id },
        include: {
          service: true,
          provider: {
            select: {
              id: true,
              businessName: true,
              city: true,
              user: { select: { phone: true } },
            },
          },
          address: true,
          events: { orderBy: { createdAt: 'asc' } },
        },
      });

      if (created?.provider.user.phone) {
        await this.notifications.enqueueBookingNotification({
          event: 'BOOKING_REQUESTED',
          bookingId: created.id,
          recipientPhone: created.provider.user.phone,
          message: `New booking request for ${created.service.name}`,
        });
      }

      return created;
    });
  }

  async transitionBooking(
    bookingId: string,
    actorId: string,
    actorRole: UserRole,
    dto: TransitionBookingDto,
  ) {
    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      include: {
        customer: { select: { userId: true } },
        provider: { select: { userId: true } },
      },
    });

    if (!booking) {
      throw new NotFoundException('Booking not found');
    }

    const isOwner =
      booking.customer.userId === actorId ||
      booking.provider.userId === actorId ||
      actorRole === UserRole.ADMIN ||
      actorRole === UserRole.SUPPORT;

    if (!isOwner) {
      throw new ForbiddenException('You are not a participant in this booking');
    }

    assertCanTransition(booking.status, dto.targetStatus, actorRole);

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.booking.update({
        where: { id: booking.id },
        data: { status: dto.targetStatus },
      });

      await tx.bookingEvent.create({
        data: {
          bookingId: booking.id,
          fromStatus: booking.status,
          toStatus: dto.targetStatus,
          actorId,
          reason: dto.reason,
        },
      });

      const result = await tx.booking.findUnique({
        where: { id: updated.id },
        include: {
          customer: { select: { user: { select: { phone: true } } } },
          events: { orderBy: { createdAt: 'asc' } },
        },
      });

      if (result?.customer.user.phone) {
        await this.notifications.enqueueBookingNotification({
          event: `BOOKING_${dto.targetStatus}`,
          bookingId: result.id,
          recipientPhone: result.customer.user.phone,
          message: `Your booking status is now ${dto.targetStatus}`,
        });
      }

      return result;
    });
  }

  async listMyBookings(userId: string, role: UserRole) {
    if (role === UserRole.ADMIN || role === UserRole.SUPPORT) {
      return this.prisma.booking.findMany({
        orderBy: { createdAt: 'desc' },
        include: {
          service: true,
          provider: { select: { id: true, businessName: true } },
          customer: { select: { id: true, userId: true } },
        },
      });
    }

    if (role === UserRole.PROVIDER) {
      return this.prisma.booking.findMany({
        where: { provider: { userId } },
        orderBy: { createdAt: 'desc' },
        include: { service: true, address: true },
      });
    }

    return this.prisma.booking.findMany({
      where: { customer: { userId } },
      orderBy: { createdAt: 'desc' },
      include: {
        service: true,
        provider: { select: { id: true, businessName: true } },
        address: true,
      },
    });
  }

  async getBookingById(bookingId: string, userId: string, role: UserRole) {
    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      include: {
        customer: { select: { id: true, userId: true } },
        provider: { select: { id: true, userId: true, businessName: true } },
        service: true,
        address: true,
        events: { orderBy: { createdAt: 'asc' } },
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
      throw new ForbiddenException('You do not have access to this booking');
    }

    return booking;
  }
}
