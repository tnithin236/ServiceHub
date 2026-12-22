import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Post,
  Query,
} from '@nestjs/common';
import { WhatsAppInboundPayload, WhatsAppService } from './whatsapp.service';

@Controller('whatsapp')
export class WhatsAppController {
  constructor(private readonly whatsappService: WhatsAppService) {}

  // Meta WhatsApp Business Cloud API webhook verification handshake
  @Get('webhook')
  verifyWebhook(
    @Query('hub.mode') mode?: string,
    @Query('hub.verify_token') token?: string,
    @Query('hub.challenge') challenge?: string,
  ) {
    const result = this.whatsappService.verifyWebhook(mode, token, challenge);
    if (!result) {
      throw new ForbiddenException('Invalid WhatsApp webhook verify token');
    }
    return result;
  }

  // Inbound WhatsApp messages -> linked to User -> AI Service Assistant
  @Post('webhook')
  handleInbound(@Body() payload: Record<string, unknown>) {
    return this.whatsappService.handleInboundWebhook(
      payload as WhatsAppInboundPayload,
    );
  }
}
