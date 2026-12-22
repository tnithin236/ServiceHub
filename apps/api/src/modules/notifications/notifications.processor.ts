import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { PrismaService } from '../../prisma/prisma.service';
import { WhatsAppService } from '../whatsapp/whatsapp.service';
import { BookingNotificationJob } from './notifications.service';

@Processor('notifications')
export class NotificationsProcessor extends WorkerHost {
  private readonly logger = new Logger(NotificationsProcessor.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly whatsapp: WhatsAppService,
  ) {
    super();
  }

  async process(job: Job<BookingNotificationJob>): Promise<void> {
    const { event, bookingId, recipientPhone, message } = job.data;

    const user = await this.prisma.user.findUnique({
      where: { phone: recipientPhone },
      select: { whatsappOptIn: true },
    });

    if (user?.whatsappOptIn) {
      const delivered = await this.whatsapp.sendTemplateMessage(
        recipientPhone,
        event.toLowerCase(),
        [bookingId, message],
      );
      if (delivered) return;
    }

    // Fallback to SMS/Push when user opted out or WhatsApp delivery fails
    this.logger.log(
      `[SMS/Push Fallback] event=${event} booking=${bookingId} to=${recipientPhone}: "${message}"`,
    );
  }
}
