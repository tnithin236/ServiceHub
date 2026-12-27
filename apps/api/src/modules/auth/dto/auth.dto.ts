import { IsEnum, IsOptional, IsString, Length, Matches } from 'class-validator';
import { UserRole } from '@prisma/client';

export class RequestOtpDto {
  @IsString()
  @Matches(/^\+91\d{10}$/, {
    message: 'phone must be +91 followed by a 10-digit mobile number',
  })
  phone: string;

  @IsOptional()
  @IsEnum(UserRole)
  role?: UserRole;
}

export class VerifyOtpDto {
  @IsString()
  @Matches(/^\+91\d{10}$/, {
    message: 'phone must be +91 followed by a 10-digit mobile number',
  })
  phone: string;

  @IsString()
  @Length(6, 6, { message: 'otp must be a 6-digit code' })
  otp: string;

  @IsOptional()
  @IsEnum(UserRole)
  role?: UserRole;

  @IsOptional()
  @IsString()
  deviceInfo?: string;
}

export class RefreshTokenDto {
  @IsString()
  refreshToken: string;
}
