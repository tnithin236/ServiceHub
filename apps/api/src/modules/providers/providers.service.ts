import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, VerificationStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import {
  AddVerificationDocumentDto,
  SearchProvidersQueryDto,
  SetProviderServicesDto,
  SetWorkingHoursDto,
  UpsertProviderProfileDto,
  VerifyProviderDto,
} from './dto/providers.dto';

export interface ProviderSearchResult {
  providerId: string;
  businessName: string;
  bio: string | null;
  city: string;
  ratingAvg: number;
  ratingCount: number;
  serviceRadiusKm: number;
  distanceMeters: number;
  minPricePaise: number;
  serviceCount: number;
  isFeatured: boolean;
}

@Injectable()
export class ProvidersService {
  constructor(private readonly prisma: PrismaService) {}

  async upsertProfile(userId: string, dto: UpsertProviderProfileDto) {
    return this.prisma.providerProfile.upsert({
      where: { userId },
      update: {
        businessName: dto.businessName,
        bio: dto.bio,
        city: dto.city,
        serviceRadiusKm: dto.serviceRadiusKm,
        latitude: dto.latitude,
        longitude: dto.longitude,
      },
      create: {
        userId,
        businessName: dto.businessName,
        bio: dto.bio,
        city: dto.city,
        serviceRadiusKm: dto.serviceRadiusKm,
        latitude: dto.latitude,
        longitude: dto.longitude,
      },
    });
  }

  async getMyProfile(userId: string) {
    const profile = await this.prisma.providerProfile.findUnique({
      where: { userId },
      include: {
        documents: true,
        providerServices: { include: { service: { include: { category: true } } } },
        workingHours: { orderBy: { dayOfWeek: 'asc' } },
      },
    });

    if (!profile) {
      throw new NotFoundException('Provider profile not found');
    }

    return profile;
  }

  async addDocument(userId: string, dto: AddVerificationDocumentDto) {
    const profile = await this.requireProviderProfile(userId);
    return this.prisma.verificationDocument.create({
      data: {
        providerId: profile.id,
        docType: dto.docType,
        fileUrl: dto.fileUrl,
      },
    });
  }

  async setServices(userId: string, dto: SetProviderServicesDto) {
    const profile = await this.requireProviderProfile(userId);

    await this.prisma.$transaction(
      dto.services.map((item) =>
        this.prisma.providerService.upsert({
          where: {
            providerId_serviceId: {
              providerId: profile.id,
              serviceId: item.serviceId,
            },
          },
          update: {
            pricePaise: item.pricePaise,
            isAvailable: item.isAvailable ?? true,
          },
          create: {
            providerId: profile.id,
            serviceId: item.serviceId,
            pricePaise: item.pricePaise,
            isAvailable: item.isAvailable ?? true,
          },
        }),
      ),
    );

    return this.getMyProfile(userId);
  }

  async setWorkingHours(userId: string, dto: SetWorkingHoursDto) {
    const profile = await this.requireProviderProfile(userId);

    await this.prisma.$transaction(
      dto.hours.map((item) =>
        this.prisma.workingHours.upsert({
          where: {
            providerId_dayOfWeek: {
              providerId: profile.id,
              dayOfWeek: item.dayOfWeek,
            },
          },
          update: {
            startTime: item.startTime,
            endTime: item.endTime,
            isOpen: item.isOpen,
          },
          create: {
            providerId: profile.id,
            dayOfWeek: item.dayOfWeek,
            startTime: item.startTime,
            endTime: item.endTime,
            isOpen: item.isOpen,
          },
        }),
      ),
    );

    return this.getMyProfile(userId);
  }

  listPendingProviders() {
    return this.prisma.providerProfile.findMany({
      where: {
        verificationStatus: {
          in: [VerificationStatus.PENDING, VerificationStatus.UNDER_REVIEW],
        },
      },
      include: {
        user: { select: { id: true, phone: true, name: true, email: true } },
        documents: true,
      },
      orderBy: { createdAt: 'asc' },
    });
  }

  async verifyProvider(
    providerId: string,
    reviewerId: string,
    dto: VerifyProviderDto,
  ) {
    const profile = await this.prisma.providerProfile.update({
      where: { id: providerId },
      data: { verificationStatus: dto.status },
    });

    await this.prisma.verificationDocument.updateMany({
      where: { providerId },
      data: {
        status: dto.status,
        reviewerId,
        notes: dto.notes,
      },
    });

    return profile;
  }

  async searchProviders(query: SearchProvidersQueryDto) {
    const categoryFilter = query.categorySlug
      ? Prisma.sql`AND c.slug = ${query.categorySlug}`
      : Prisma.empty;
    const maxPriceFilter = query.maxPricePaise
      ? Prisma.sql`AND ps."pricePaise" <= ${query.maxPricePaise}`
      : Prisma.empty;
    const minRatingFilter = query.minRating
      ? Prisma.sql`AND pp."ratingAvg" >= ${query.minRating}`
      : Prisma.empty;

    // PostGIS geography distance query: matches verified providers whose serviceRadiusKm covers (lat, lng)
    const rows = await this.prisma.$queryRaw<ProviderSearchResult[]>`
      SELECT
        pp.id AS "providerId",
        pp."businessName",
        pp.bio,
        pp.city,
        pp."ratingAvg",
        pp."ratingCount",
        pp."serviceRadiusKm",
        ROUND(
          ST_Distance(
            ST_SetSRID(ST_MakePoint(pp.longitude, pp.latitude), 4326)::geography,
            ST_SetSRID(ST_MakePoint(${query.lng}, ${query.lat}), 4326)::geography
          )
        )::int AS "distanceMeters",
        MIN(ps."pricePaise")::int AS "minPricePaise",
        COUNT(DISTINCT ps.id)::int AS "serviceCount",
        BOOL_OR(fl.id IS NOT NULL) AS "isFeatured"
      FROM "ProviderProfile" pp
      JOIN "ProviderService" ps ON ps."providerId" = pp.id AND ps."isAvailable" = true
      JOIN "Service" s ON s.id = ps."serviceId" AND s."isActive" = true
      JOIN "Category" c ON c.id = s."categoryId" AND c."isActive" = true
      LEFT JOIN "FeaturedListing" fl
        ON fl."providerId" = pp.id
        AND fl."isActive" = true
        AND fl."endsAt" > NOW()
      WHERE pp."verificationStatus" = 'VERIFIED'
        AND pp.latitude IS NOT NULL
        AND pp.longitude IS NOT NULL
        AND ST_DWithin(
          ST_SetSRID(ST_MakePoint(pp.longitude, pp.latitude), 4326)::geography,
          ST_SetSRID(ST_MakePoint(${query.lng}, ${query.lat}), 4326)::geography,
          pp."serviceRadiusKm" * 1000
        )
        ${categoryFilter}
        ${maxPriceFilter}
        ${minRatingFilter}
      GROUP BY pp.id
      ORDER BY "isFeatured" DESC, pp."ratingAvg" DESC, "distanceMeters" ASC
      LIMIT 25
    `;

    return rows;
  }

  private async requireProviderProfile(userId: string) {
    const profile = await this.prisma.providerProfile.findUnique({
      where: { userId },
    });
    if (!profile) {
      throw new NotFoundException(
        'Create your provider profile first via POST /api/providers/profile',
      );
    }
    return profile;
  }
}
