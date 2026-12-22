import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { BookingStatus, UserRole, VerificationStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { PaymentsService } from '../payments/payments.service';
import {
  CreateCommissionRuleDto,
  CreateDisputeDto,
  ResolveDisputeDto,
  UpdateUserStatusDto,
} from './dto/admin.dto';

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly paymentsService: PaymentsService,
  ) {}

  async getAnalytics() {
    const [
      totalBookings,
      completedBookings,
      cancelledBookings,
      revenueAgg,
      verifiedProviders,
      pendingProviders,
      totalCustomers,
      openDisputes,
    ] = await Promise.all([
      this.prisma.booking.count(),
      this.prisma.booking.count({
        where: {
          status: { in: [BookingStatus.COMPLETED, BookingStatus.SETTLED] },
        },
      }),
      this.prisma.booking.count({
        where: {
          status: {
            in: [
              BookingStatus.CANCELLED_BY_CUSTOMER,
              BookingStatus.CANCELLED_BY_PROVIDER,
            ],
          },
        },
      }),
      this.prisma.booking.aggregate({
        where: {
          status: {
            in: [
              BookingStatus.CONFIRMED,
              BookingStatus.PROVIDER_EN_ROUTE,
              BookingStatus.IN_PROGRESS,
              BookingStatus.COMPLETED,
              BookingStatus.SETTLED,
            ],
          },
        },
        _sum: {
          totalAmountPaise: true,
          commissionPaise: true,
          providerEarningPaise: true,
        },
      }),
      this.prisma.providerProfile.count({
        where: { verificationStatus: VerificationStatus.VERIFIED },
      }),
      this.prisma.providerProfile.count({
        where: {
          verificationStatus: {
            in: [VerificationStatus.PENDING, VerificationStatus.UNDER_REVIEW],
          },
        },
      }),
      this.prisma.customerProfile.count(),
      this.prisma.dispute.count({ where: { status: 'OPEN' } }),
    ]);

    const gmvPaise = revenueAgg._sum.totalAmountPaise ?? 0;
    const commissionPaise = revenueAgg._sum.commissionPaise ?? 0;
    const providerEarningsPaise = revenueAgg._sum.providerEarningPaise ?? 0;
    const takeRatePct =
      gmvPaise > 0 ? Number(((commissionPaise / gmvPaise) * 100).toFixed(2)) : 0;
    const cancellationRatePct =
      totalBookings > 0
        ? Number(((cancelledBookings / totalBookings) * 100).toFixed(2))
        : 0;

    return {
      gmvPaise,
      commissionPaise,
      providerEarningsPaise,
      takeRatePct,
      totalBookings,
      completedBookings,
      cancelledBookings,
      cancellationRatePct,
      verifiedProviders,
      pendingProviders,
      totalCustomers,
      openDisputes,
    };
  }

  async raiseDispute(userId: string, role: UserRole, dto: CreateDisputeDto) {
    const booking = await this.prisma.booking.findUnique({
      where: { id: dto.bookingId },
      include: {
        customer: { select: { userId: true } },
        provider: { select: { userId: true } },
        dispute: true,
      },
    });

    if (!booking) {
      throw new NotFoundException('Booking not found');
    }

    const isParticipant =
      booking.customer.userId === userId || booking.provider.userId === userId;
    if (!isParticipant) {
      throw new ForbiddenException('You are not a participant in this booking');
    }

    if (booking.dispute) {
      throw new BadRequestException('A dispute already exists for this booking');
    }

    return this.prisma.$transaction(async (tx) => {
      const dispute = await tx.dispute.create({
        data: {
          bookingId: booking.id,
          raisedBy: role,
          reason: dto.reason,
          status: 'OPEN',
        },
      });

      await tx.booking.update({
        where: { id: booking.id },
        data: { status: BookingStatus.DISPUTED },
      });

      await tx.bookingEvent.create({
        data: {
          bookingId: booking.id,
          fromStatus: booking.status,
          toStatus: BookingStatus.DISPUTED,
          actorId: userId,
          reason: dto.reason,
        },
      });

      return dispute;
    });
  }

  listDisputes() {
    return this.prisma.dispute.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        booking: {
          include: {
            service: true,
            provider: { select: { id: true, businessName: true } },
          },
        },
      },
    });
  }

  async resolveDispute(
    disputeId: string,
    actorId: string,
    dto: ResolveDisputeDto,
  ) {
    const dispute = await this.prisma.dispute.findUnique({
      where: { id: disputeId },
    });
    if (!dispute) {
      throw new NotFoundException('Dispute not found');
    }

    if (dto.issueRefund) {
      await this.paymentsService.refundBooking(actorId, {
        bookingId: dispute.bookingId,
        reason: `Dispute resolved with refund: ${dto.resolution}`,
      });
    }

    return this.prisma.dispute.update({
      where: { id: disputeId },
      data: {
        status: 'RESOLVED',
        resolution: dto.resolution,
      },
    });
  }

  updateUserStatus(userId: string, dto: UpdateUserStatusDto) {
    return this.prisma.user.update({
      where: { id: userId },
      data: { status: dto.status },
      select: { id: true, phone: true, role: true, status: true },
    });
  }

  createCommissionRule(dto: CreateCommissionRuleDto) {
    return this.prisma.commissionRule.create({
      data: {
        categoryId: dto.categoryId,
        percentage: dto.percentage,
      },
    });
  }
}
