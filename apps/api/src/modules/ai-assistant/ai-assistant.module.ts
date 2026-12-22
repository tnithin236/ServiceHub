import { Module } from '@nestjs/common';
import { BookingsModule } from '../bookings/bookings.module';
import { ProvidersModule } from '../providers/providers.module';
import { AiAssistantController } from './ai-assistant.controller';
import { AiAssistantService } from './ai-assistant.service';
import { AssistantToolsService } from './assistant-tools.service';

@Module({
  imports: [ProvidersModule, BookingsModule],
  controllers: [AiAssistantController],
  providers: [AiAssistantService, AssistantToolsService],
  exports: [AiAssistantService],
})
export class AiAssistantModule {}
