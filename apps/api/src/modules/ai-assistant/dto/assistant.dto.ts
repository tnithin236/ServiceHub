import {
  IsDateString,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';

export class AssistantChatDto {
  @IsOptional()
  @IsString()
  conversationId?: string;

  @IsString()
  message: string;

  @IsOptional()
  @IsNumber()
  @Min(-90)
  @Max(90)
  latitude?: number;

  @IsOptional()
  @IsNumber()
  @Min(-180)
  @Max(180)
  longitude?: number;
}

export class ConfirmBookingDraftDto {
  @IsString()
  conversationId: string;

  @IsString()
  providerId: string;

  @IsString()
  serviceId: string;

  @IsString()
  addressId: string;

  @IsDateString()
  scheduledAt: string;

  @IsOptional()
  @IsString()
  notes?: string;
}
