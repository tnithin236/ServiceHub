import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  ActivateFeaturedListingDto,
  ActivateSubscriptionDto,
  CreatePromoCodeDto,
  ValidatePromoDto,
} from './dto/growth.dto';

const PLAN_CONFIG = {
  PRO: { commissionPct: 12, monthlyPricePaise: 49900 },
  GROWTH: { commissionPct: 10, monthlyPricePaise: 99900 },
};

@Injectable()
export class GrowthService {
  constructor(private readonly prisma: PrismaService) {}

  async activateSubscription(userId: string, dto: ActivateSubscriptionDto) {
    const provider = await this.prisma.providerProfile.findUnique({
      where: { userId },
    });
    if (!provider) {
      throw new NotFoundException('Provider profile not found');
    }

    const cfg = PLAN_CONFIG[dto.plan];
    const endsAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

    await this.prisma.subscription.updateMany({
      where: { providerId: provider.id, isActive: true },
      data: { isActive: false },
    });

    return this.prisma.subscription.create({
      data: {
        providerId: provider.id,
        plan: dto.plan,
        commissionPct: cfg.commissionPct,
        monthlyPricePaise: cfg.monthlyPricePaise,
        endsAt,
      },
    });
  }

  async activateFeaturedListing(
    userId: string,
    dto: ActivateFeaturedListingDto,
  ) {
    const provider = await this.prisma.providerProfile.findUnique({
      where: { userId },
    });
    if (!provider) {
      throw new NotFoundException('Provider profile not found');
    }

    const days = dto.durationDays ?? 7;
    const endsAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000);

    return this.prisma.featuredListing.create({
      data: {
        providerId: provider.id,
        boostScore: 100,
        endsAt,
      },
    });
  }

  createPromoCode(dto: CreatePromoCodeDto) {
    return this.prisma.promoCode.create({
      data: {
        code: dto.code.trim().toUpperCase(),
        discountPct: dto.discountPct,
        maxDiscountPaise: dto.maxDiscountPaise,
        minOrderPaise: dto.minOrderPaise ?? 0,
        usageLimit: dto.usageLimit ?? 100,
        expiresAt: new Date(dto.expiresAt),
      },
    });
  }

  async validatePromoCode(dto: ValidatePromoDto) {
    const code = dto.code.trim().toUpperCase();
    const promo = await this.prisma.promoCode.findUnique({
      where: { code },
    });

    if (!promo || !promo.isActive) {
      throw new BadRequestException('Invalid or inactive promo code');
    }
    if (promo.expiresAt < new Date()) {
      throw new BadRequestException('Promo code has expired');
    }
    if (promo.usedCount >= promo.usageLimit) {
      throw new BadRequestException('Promo code usage limit reached');
    }
    if (dto.baseAmountPaise < promo.minOrderPaise) {
      throw new BadRequestException(
        `Minimum order of ₹${(promo.minOrderPaise / 100).toFixed(0)} required for ${code}`,
      );
    }

    const rawDiscount = Math.round(
      (dto.baseAmountPaise * promo.discountPct) / 100,
    );
    const discountPaise = Math.min(rawDiscount, promo.maxDiscountPaise);

    return {
      code: promo.code,
      discountPaise,
      finalAmountPaise: Math.max(0, dto.baseAmountPaise - discountPaise),
    };
  }
}
