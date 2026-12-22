import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import {
  CurrentUser,
  JwtPayload,
} from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { AiAssistantService } from './ai-assistant.service';
import {
  AssistantChatDto,
  ConfirmBookingDraftDto,
} from './dto/assistant.dto';

@Controller('assistant')
@UseGuards(JwtAuthGuard, RolesGuard)
export class AiAssistantController {
  constructor(private readonly assistantService: AiAssistantService) {}

  @Roles(UserRole.CUSTOMER)
  @Post('chat')
  chat(@CurrentUser() user: JwtPayload, @Body() dto: AssistantChatDto) {
    return this.assistantService.chat(user.sub, dto);
  }

  @Roles(UserRole.CUSTOMER)
  @Post('confirm')
  confirmDraft(
    @CurrentUser() user: JwtPayload,
    @Body() dto: ConfirmBookingDraftDto,
  ) {
    return this.assistantService.confirmDraft(user.sub, dto);
  }

  @Get('conversations/:id')
  getConversation(
    @Param('id') id: string,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.assistantService.getConversation(id, user.sub);
  }
}
