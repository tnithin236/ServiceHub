import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { BookingNotificationJob } from './notifications.service';

@Processor('notifications')
export class NotificationsProcessor extends WorkerHost {
  private readonly logger = new Logger(NotificationsProcessor.name);

  async process(job: Job<BookingNotificationJob>): Promise<void> {
    const { event, bookingId, recipientPhone, message } = job.data;
    // Production: dispatch via WhatsApp Business Cloud API / SMS / FCM
    this.logger.log(
      `[Queue] Dispatched ${event} for booking=${bookingId} to ${recipientPhone}: "${message}"`,
    );
  }
}
