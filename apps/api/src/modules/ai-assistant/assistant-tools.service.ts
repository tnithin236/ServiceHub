import { Injectable } from '@nestjs/common';
import { BookingStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { ProvidersService } from '../providers/providers.service';

@Injectable()
export class AssistantToolsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly providersService: ProvidersService,
  ) {}

  /** Tool 1: search_providers(category, location) */
  async searchProviders(categorySlug: string, lat: number, lng: number) {
    const results = await this.providersService.searchProviders({
      categorySlug,
      lat,
      lng,
    });
    return results.slice(0, 3);
  }

  /** Tool 2: get_pricing(provider, service) */
  async getPricing(providerId: string, serviceId?: string) {
    const items = await this.prisma.providerService.findMany({
      where: {
        providerId,
        isAvailable: true,
        ...(serviceId ? { serviceId } : {}),
      },
      include: {
        service: { include: { category: true } },
      },
    });

    return items.map((i) => ({
      serviceId: i.serviceId,
      serviceName: i.service.name,
      categorySlug: i.service.category.slug,
      pricePaise: i.pricePaise,
      unit: i.service.unit,
    }));
  }

  /** Tool 3: check_availability(provider, slot) */
  async checkAvailability(providerId: string, scheduledAtIso: string) {
    const slot = new Date(scheduledAtIso);
    const windowStart = new Date(slot.getTime() - 60 * 60 * 1000);
    const windowEnd = new Date(slot.getTime() + 60 * 60 * 1000);

    const conflictingBooking = await this.prisma.booking.findFirst({
      where: {
        providerId,
        scheduledAt: { gte: windowStart, lte: windowEnd },
        status: {
          in: [
            BookingStatus.REQUESTED,
            BookingStatus.PROVIDER_ACCEPTED,
            BookingStatus.CONFIRMED,
            BookingStatus.PROVIDER_EN_ROUTE,
            BookingStatus.IN_PROGRESS,
          ],
        },
      },
    });

    const timeOff = await this.prisma.timeOff.findFirst({
      where: {
        providerId,
        startsAt: { lte: slot },
        endsAt: { gte: slot },
      },
    });

    return {
      providerId,
      slot: scheduledAtIso,
      available: !conflictingBooking && !timeOff,
    };
  }

  /** Tool 4: create_booking_draft(...) — prepares a draft for explicit user confirmation */
  async createBookingDraft(params: {
    userId: string;
    providerId: string;
    serviceId: string;
    scheduledAt: string;
  }) {
    const customer = await this.prisma.customerProfile.findUnique({
      where: { userId: params.userId },
      include: { addresses: { orderBy: { isDefault: 'desc' }, take: 1 } },
    });

    const ps = await this.prisma.providerService.findUnique({
      where: {
        providerId_serviceId: {
          providerId: params.providerId,
          serviceId: params.serviceId,
        },
      },
      include: {
        provider: { select: { id: true, businessName: true } },
        service: { select: { id: true, name: true } },
      },
    });

    if (!ps) return null;

    return {
      providerId: ps.provider.id,
      providerName: ps.provider.businessName,
      serviceId: ps.service.id,
      serviceName: ps.service.name,
      pricePaise: ps.pricePaise,
      addressId: customer?.addresses[0]?.id ?? null,
      addressLabel: customer?.addresses[0]?.label ?? null,
      scheduledAt: params.scheduledAt,
      requiresExplicitConfirmation: true,
    };
  }
}
