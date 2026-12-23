import { BookingStatus } from '@prisma/client';
import { IsDateString, IsEnum, IsOptional, IsString } from 'class-validator';

export class CreateBookingDto {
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

  @IsOptional()
  @IsString()
  promoCode?: string;
}

export class TransitionBookingDto {
  @IsEnum(BookingStatus)
  targetStatus: BookingStatus;

  @IsOptional()
  @IsString()
  reason?: string;
}
