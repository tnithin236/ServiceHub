import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { VerificationStatus } from '@prisma/client';

export class UpsertProviderProfileDto {
  @IsString()
  businessName: string;

  @IsOptional()
  @IsString()
  bio?: string;

  @IsString()
  city: string;

  @IsNumber()
  @Min(1)
  @Max(100)
  serviceRadiusKm: number;

  @IsNumber()
  @Min(-90)
  @Max(90)
  latitude: number;

  @IsNumber()
  @Min(-180)
  @Max(180)
  longitude: number;
}

export class AddVerificationDocumentDto {
  @IsString()
  docType: string;

  @IsString()
  fileUrl: string;
}

export class ProviderServiceItemDto {
  @IsString()
  serviceId: string;

  @IsInt()
  @Min(100)
  pricePaise: number;

  @IsOptional()
  @IsBoolean()
  isAvailable?: boolean;
}

export class SetProviderServicesDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ProviderServiceItemDto)
  services: ProviderServiceItemDto[];
}

export class WorkingHoursItemDto {
  @IsInt()
  @Min(0)
  @Max(6)
  dayOfWeek: number;

  @IsString()
  startTime: string;

  @IsString()
  endTime: string;

  @IsBoolean()
  isOpen: boolean;
}

export class SetWorkingHoursDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => WorkingHoursItemDto)
  hours: WorkingHoursItemDto[];
}

export class VerifyProviderDto {
  @IsEnum(VerificationStatus)
  status: VerificationStatus;

  @IsOptional()
  @IsString()
  notes?: string;
}

export class SearchProvidersQueryDto {
  @IsOptional()
  @IsString()
  categorySlug?: string;

  @Type(() => Number)
  @IsNumber()
  @Min(-90)
  @Max(90)
  lat: number;

  @Type(() => Number)
  @IsNumber()
  @Min(-180)
  @Max(180)
  lng: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(100)
  maxPricePaise?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(5)
  minRating?: number;
}
