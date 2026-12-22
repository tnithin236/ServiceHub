import { describe, it } from 'node:test';
import * as assert from 'node:assert/strict';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { BookingStatus, UserRole } from '@prisma/client';
import {
  ALLOWED_TRANSITIONS,
  assertCanTransition,
} from '../src/modules/bookings/booking-state-machine';

describe('Booking State Machine', () => {
  it('allows the full happy-path lifecycle with proper roles', () => {
    assert.doesNotThrow(() =>
      assertCanTransition(
        BookingStatus.REQUESTED,
        BookingStatus.PROVIDER_ACCEPTED,
        UserRole.PROVIDER,
      ),
    );
    assert.doesNotThrow(() =>
      assertCanTransition(
        BookingStatus.PROVIDER_ACCEPTED,
        BookingStatus.CONFIRMED,
        UserRole.CUSTOMER,
      ),
    );
    assert.doesNotThrow(() =>
      assertCanTransition(
        BookingStatus.CONFIRMED,
        BookingStatus.PROVIDER_EN_ROUTE,
        UserRole.PROVIDER,
      ),
    );
    assert.doesNotThrow(() =>
      assertCanTransition(
        BookingStatus.PROVIDER_EN_ROUTE,
        BookingStatus.IN_PROGRESS,
        UserRole.PROVIDER,
      ),
    );
    assert.doesNotThrow(() =>
      assertCanTransition(
        BookingStatus.IN_PROGRESS,
        BookingStatus.COMPLETED,
        UserRole.CUSTOMER,
      ),
    );
    assert.doesNotThrow(() =>
      assertCanTransition(
        BookingStatus.COMPLETED,
        BookingStatus.SETTLED,
        UserRole.ADMIN,
      ),
    );
  });

  it('blocks invalid state jumps with BadRequestException', () => {
    assert.throws(
      () =>
        assertCanTransition(
          BookingStatus.REQUESTED,
          BookingStatus.COMPLETED,
          UserRole.CUSTOMER,
        ),
      BadRequestException,
    );
  });

  it('blocks unauthorized role transitions with ForbiddenException', () => {
    assert.throws(
      () =>
        assertCanTransition(
          BookingStatus.REQUESTED,
          BookingStatus.PROVIDER_ACCEPTED,
          UserRole.CUSTOMER,
        ),
      ForbiddenException,
    );

    assert.throws(
      () =>
        assertCanTransition(
          BookingStatus.PROVIDER_ACCEPTED,
          BookingStatus.CONFIRMED,
          UserRole.PROVIDER,
        ),
      ForbiddenException,
    );
  });

  it('ensures terminal states have no outgoing transitions', () => {
    assert.deepEqual(ALLOWED_TRANSITIONS[BookingStatus.SETTLED], []);
    assert.deepEqual(ALLOWED_TRANSITIONS[BookingStatus.REJECTED], []);
    assert.deepEqual(ALLOWED_TRANSITIONS[BookingStatus.EXPIRED], []);
    assert.deepEqual(ALLOWED_TRANSITIONS[BookingStatus.REFUNDED], []);
  });
});
