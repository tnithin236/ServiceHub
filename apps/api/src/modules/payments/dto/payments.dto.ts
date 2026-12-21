import { IsInt, IsOptional, IsString, Min } from 'class-validator';

export class CreatePaymentOrderDto {
  @IsString()
  bookingId: string;
}

export class RefundBookingDto {
  @IsString()
  bookingId: string;

  @IsOptional()
  @IsInt()
  @Min(100)
  amountPaise?: number;

  @IsOptional()
  @IsString()
  reason?: string;
}
