import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../prisma/prisma.service';
import { AiAssistantService } from '../ai-assistant/ai-assistant.service';

export interface WhatsAppInboundPayload {
  entry?: Array<{
    changes?: Array<{
      value?: {
        messages?: Array<{
          from: string;
          type: string;
          text?: { body: string };
        }>;
      };
    }>;
  }>;
}

@Injectable()
export class WhatsAppService {
  private readonly logger = new Logger(WhatsAppService.name);

  constructor(
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
    private readonly aiAssistant: AiAssistantService,
  ) {}

  verifyWebhook(mode?: string, token?: string, challenge?: string) {
    const expected =
      this.config.get<string>('WHATSAPP_VERIFY_TOKEN') ??
      'servicehub_wa_verify_token';

    if (mode === 'subscribe' && token === expected && challenge) {
      return challenge;
    }
    return null;
  }

  async handleInboundWebhook(payload: WhatsAppInboundPayload) {
    const messages =
      payload.entry?.[0]?.changes?.[0]?.value?.messages ?? [];

    if (messages.length === 0) {
      return { status: 'ignored', reason: 'no_messages' };
    }

    const results: Array<Record<string, unknown>> = [];

    for (const msg of messages) {
      if (msg.type !== 'text' || !msg.text?.body) continue;

      const normalizedPhone = msg.from.startsWith('+')
        ? msg.from
        : `+${msg.from}`;

      // Link WhatsApp number to User account (create customer if new)
      let user = await this.prisma.user.findUnique({
        where: { phone: normalizedPhone },
      });

      if (!user) {
        user = await this.prisma.user.create({
          data: {
            phone: normalizedPhone,
            role: 'CUSTOMER',
            whatsappOptIn: true,
            customerProfile: { create: {} },
          },
        });
      }

      // Route free-form 24h session message to the AI Service Assistant
      const assistantRes = await this.aiAssistant.chat(user.id, {
        message: msg.text.body,
      });

      await this.sendSessionMessage(normalizedPhone, assistantRes.reply);

      results.push({
        from: normalizedPhone,
        conversationId: assistantRes.conversationId,
        escalated: assistantRes.escalated,
        reply: assistantRes.reply,
      });
    }

    return { status: 'processed', results };
  }

  async sendTemplateMessage(
    toPhone: string,
    templateName: string,
    bodyParams: string[],
  ): Promise<boolean> {
    const accessToken = this.config.get<string>('WHATSAPP_ACCESS_TOKEN');
    const phoneNumberId = this.config.get<string>('WHATSAPP_PHONE_NUMBER_ID');
    const toDigits = toPhone.replace(/^\+/, '');

    if (accessToken && phoneNumberId) {
      const res = await fetch(
        `https://graph.facebook.com/v20.0/${phoneNumberId}/messages`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            messaging_product: 'whatsapp',
            to: toDigits,
            type: 'template',
            template: {
              name: templateName,
              language: { code: 'en' },
              components: [
                {
                  type: 'body',
                  parameters: bodyParams.map((text) => ({ type: 'text', text })),
                },
              ],
            },
          }),
        },
      );
      return res.ok;
    }

    this.logger.log(
      `[WhatsApp Mock Template] to=${toPhone} template=${templateName} params=${JSON.stringify(bodyParams)}`,
    );
    return true;
  }

  async sendSessionMessage(toPhone: string, text: string): Promise<boolean> {
    const accessToken = this.config.get<string>('WHATSAPP_ACCESS_TOKEN');
    const phoneNumberId = this.config.get<string>('WHATSAPP_PHONE_NUMBER_ID');
    const toDigits = toPhone.replace(/^\+/, '');

    if (accessToken && phoneNumberId) {
      const res = await fetch(
        `https://graph.facebook.com/v20.0/${phoneNumberId}/messages`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            messaging_product: 'whatsapp',
            to: toDigits,
            type: 'text',
            text: { body: text },
          }),
        },
      );
      return res.ok;
    }

    this.logger.log(`[WhatsApp Mock Session] to=${toPhone}: "${text}"`);
    return true;
  }
}
