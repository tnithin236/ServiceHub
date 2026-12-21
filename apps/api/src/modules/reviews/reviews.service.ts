import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { BookingStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateReviewDto, ModerateReviewDto } from './dto/reviews.dto';

@Injectable()
export class ReviewsService {
  constructor(private readonly prisma: PrismaService) {}

  async createReview(userId: string, dto: CreateReviewDto) {
    const booking = await this.prisma.booking.findUnique({
      where: { id: dto.bookingId },
      include: {
        customer: { select: { id: true, userId: true } },
        review: true,
      },
    });

    if (!booking) {
      throw new NotFoundException('Booking not found');
    }

    if (booking.customer.userId !== userId) {
      throw new ForbiddenException('You can only review your own bookings');
    }

    const reviewableStatuses: BookingStatus[] = [
      BookingStatus.COMPLETED,
      BookingStatus.SETTLED,
    ];
    if (!reviewableStatuses.includes(booking.status)) {
      throw new BadRequestException(
        `Only COMPLETED or SETTLED bookings can be reviewed (current: ${booking.status})`,
      );
    }

    if (booking.review) {
      throw new BadRequestException('This booking has already been reviewed');
    }

    return this.prisma.$transaction(async (tx) => {
      const review = await tx.review.create({
        data: {
          bookingId: booking.id,
          customerId: booking.customer.id,
          providerId: booking.providerId,
          rating: dto.rating,
          comment: dto.comment,
        },
      });

      const stats = await tx.review.aggregate({
        where: { providerId: booking.providerId, isFlagged: false },
        _avg: { rating: true },
        _count: { rating: true },
      });

      await tx.providerProfile.update({
        where: { id: booking.providerId },
        data: {
          ratingAvg: Number((stats._avg.rating ?? 0).toFixed(2)),
          ratingCount: stats._count.rating,
        },
      });

      return review;
    });
  }

  listProviderReviews(providerId: string) {
    return this.prisma.review.findMany({
      where: { providerId, isFlagged: false },
      orderBy: { createdAt: 'desc' },
      include: {
        customer: {
          select: {
            user: { select: { name: true } },
          },
        },
      },
    });
  }

  async moderateReview(reviewId: string, dto: ModerateReviewDto) {
    const existing = await this.prisma.review.findUnique({
      where: { id: reviewId },
    });
    if (!existing) {
      throw new NotFoundException('Review not found');
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.review.update({
        where: { id: reviewId },
        data: { isFlagged: dto.isFlagged },
      });

      const stats = await tx.review.aggregate({
        where: { providerId: existing.providerId, isFlagged: false },
        _avg: { rating: true },
        _count: { rating: true },
      });

      await tx.providerProfile.update({
        where: { id: existing.providerId },
        data: {
          ratingAvg: Number((stats._avg.rating ?? 0).toFixed(2)),
          ratingCount: stats._count.rating,
        },
      });

      return updated;
    });
  }
}
