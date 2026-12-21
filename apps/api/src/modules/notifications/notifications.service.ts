import { InjectQueue } from '@nestjs/bullmq';
import { Injectable } from '@nestjs/common';
import { Queue } from 'bullmq';

export interface BookingNotificationJob {
  event: string;
  bookingId: string;
  recipientPhone: string;
  message: string;
}

@Injectable()
export class NotificationsService {
  constructor(
    @InjectQueue('notifications')
    private readonly notificationsQueue: Queue<BookingNotificationJob>,
  ) {}

  async enqueueBookingNotification(payload: BookingNotificationJob) {
    await this.notificationsQueue.add('booking-notification', payload, {
      attempts: 3,
      backoff: { type: 'exponential', delay: 2000 },
      removeOnComplete: 100,
    });
  }
}
