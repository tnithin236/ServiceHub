import { IsBoolean, IsEnum, IsNumber, IsOptional, IsString, Max, Min } from 'class-validator';
import { UserStatus } from '@prisma/client';

export class CreateDisputeDto {
  @IsString()
  bookingId: string;

  @IsString()
  reason: string;
}

export class ResolveDisputeDto {
  @IsString()
  resolution: string;

  @IsOptional()
  @IsBoolean()
  issueRefund?: boolean;
}

export class UpdateUserStatusDto {
  @IsEnum(UserStatus)
  status: UserStatus;
}

export class CreateCommissionRuleDto {
  @IsString()
  categoryId: string;

  @IsNumber()
  @Min(1)
  @Max(50)
  percentage: number;
}
