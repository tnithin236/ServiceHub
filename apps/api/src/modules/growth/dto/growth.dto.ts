import {
  IsDateString,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';

export class ActivateSubscriptionDto {
  @IsIn(['PRO', 'GROWTH'])
  plan: 'PRO' | 'GROWTH';
}

export class ActivateFeaturedListingDto {
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(90)
  durationDays?: number;
}

export class CreatePromoCodeDto {
  @IsString()
  code: string;

  @IsNumber()
  @Min(1)
  @Max(80)
  discountPct: number;

  @IsInt()
  @Min(100)
  maxDiscountPaise: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  minOrderPaise?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  usageLimit?: number;

  @IsDateString()
  expiresAt: string;
}

export class ValidatePromoDto {
  @IsString()
  code: string;

  @IsInt()
  @Min(100)
  baseAmountPaise: number;
}
