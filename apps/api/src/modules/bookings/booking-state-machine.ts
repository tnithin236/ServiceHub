import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { BookingStatus, UserRole } from '@prisma/client';

/**
 * Declarative booking state machine matching Section 6.1 of the architecture plan:
 * REQUESTED -> PROVIDER_ACCEPTED -> CONFIRMED -> PROVIDER_EN_ROUTE -> IN_PROGRESS -> COMPLETED -> SETTLED
 */
export const ALLOWED_TRANSITIONS: Record<BookingStatus, BookingStatus[]> = {
  [BookingStatus.REQUESTED]: [
    BookingStatus.PROVIDER_ACCEPTED,
    BookingStatus.REJECTED,
    BookingStatus.EXPIRED,
    BookingStatus.CANCELLED_BY_CUSTOMER,
  ],
  [BookingStatus.PROVIDER_ACCEPTED]: [
    BookingStatus.CONFIRMED,
    BookingStatus.CANCELLED_BY_CUSTOMER,
    BookingStatus.CANCELLED_BY_PROVIDER,
    BookingStatus.RESCHEDULED,
  ],
  [BookingStatus.CONFIRMED]: [
    BookingStatus.PROVIDER_EN_ROUTE,
    BookingStatus.CANCELLED_BY_CUSTOMER,
    BookingStatus.CANCELLED_BY_PROVIDER,
    BookingStatus.RESCHEDULED,
  ],
  [BookingStatus.PROVIDER_EN_ROUTE]: [
    BookingStatus.IN_PROGRESS,
    BookingStatus.CANCELLED_BY_CUSTOMER,
    BookingStatus.CANCELLED_BY_PROVIDER,
  ],
  [BookingStatus.IN_PROGRESS]: [
    BookingStatus.COMPLETED,
    BookingStatus.DISPUTED,
  ],
  [BookingStatus.COMPLETED]: [
    BookingStatus.SETTLED,
    BookingStatus.DISPUTED,
  ],
  [BookingStatus.RESCHEDULED]: [
    BookingStatus.PROVIDER_ACCEPTED,
    BookingStatus.CONFIRMED,
    BookingStatus.CANCELLED_BY_CUSTOMER,
    BookingStatus.CANCELLED_BY_PROVIDER,
  ],
  [BookingStatus.DISPUTED]: [
    BookingStatus.REFUNDED,
    BookingStatus.SETTLED,
  ],
  [BookingStatus.SETTLED]: [],
  [BookingStatus.REJECTED]: [],
  [BookingStatus.EXPIRED]: [],
  [BookingStatus.CANCELLED_BY_CUSTOMER]: [BookingStatus.REFUNDED],
  [BookingStatus.CANCELLED_BY_PROVIDER]: [BookingStatus.REFUNDED],
  [BookingStatus.REFUNDED]: [],
};

const ROLE_ALLOWED_TARGETS: Record<UserRole, BookingStatus[]> = {
  [UserRole.CUSTOMER]: [
    BookingStatus.CONFIRMED,
    BookingStatus.COMPLETED,
    BookingStatus.CANCELLED_BY_CUSTOMER,
    BookingStatus.RESCHEDULED,
    BookingStatus.DISPUTED,
  ],
  [UserRole.PROVIDER]: [
    BookingStatus.PROVIDER_ACCEPTED,
    BookingStatus.REJECTED,
    BookingStatus.PROVIDER_EN_ROUTE,
    BookingStatus.IN_PROGRESS,
    BookingStatus.CANCELLED_BY_PROVIDER,
    BookingStatus.DISPUTED,
  ],
  [UserRole.ADMIN]: Object.values(BookingStatus),
  [UserRole.SUPPORT]: [
    BookingStatus.EXPIRED,
    BookingStatus.DISPUTED,
    BookingStatus.REFUNDED,
    BookingStatus.SETTLED,
    BookingStatus.CANCELLED_BY_CUSTOMER,
    BookingStatus.CANCELLED_BY_PROVIDER,
  ],
};

export function assertCanTransition(
  currentStatus: BookingStatus,
  targetStatus: BookingStatus,
  actorRole: UserRole,
) {
  const allowedNext = ALLOWED_TRANSITIONS[currentStatus] ?? [];
  if (!allowedNext.includes(targetStatus)) {
    throw new BadRequestException(
      `Invalid booking transition from ${currentStatus} to ${targetStatus}`,
    );
  }

  const allowedForRole = ROLE_ALLOWED_TARGETS[actorRole] ?? [];
  if (!allowedForRole.includes(targetStatus)) {
    throw new ForbiddenException(
      `Role ${actorRole} cannot transition a booking to ${targetStatus}`,
    );
  }
}
