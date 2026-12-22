import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { BookingsService } from '../bookings/bookings.service';
import { AssistantToolsService } from './assistant-tools.service';
import { AssistantChatDto, ConfirmBookingDraftDto } from './dto/assistant.dto';

const ESCALATION_KEYWORDS = [
  'refund',
  'complaint',
  'scam',
  'fraud',
  'overcharged',
  'damaged',
  'human',
  'support agent',
];

const CATEGORY_KEYWORDS: Array<{ slug: string; keywords: string[] }> = [
  {
    slug: 'electrician',
    keywords: ['electrician', 'fan', 'switch', 'wiring', 'mcb', 'fuse', 'light'],
  },
  {
    slug: 'plumber',
    keywords: ['plumber', 'plumbing', 'tap', 'pipe', 'leak', 'sink', 'drain'],
  },
  {
    slug: 'home-cleaning',
    keywords: ['clean', 'cleaning', 'bathroom', 'kitchen', 'deep clean', '2bhk'],
  },
  {
    slug: 'ac-appliance-repair',
    keywords: ['ac', 'air conditioner', 'gas refill', 'washing machine', 'fridge'],
  },
];

@Injectable()
export class AiAssistantService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tools: AssistantToolsService,
    private readonly bookingsService: BookingsService,
  ) {}

  async chat(userId: string, dto: AssistantChatDto) {
    const conversation = dto.conversationId
      ? await this.prisma.assistantConversation.findUnique({
          where: { id: dto.conversationId },
        })
      : await this.prisma.assistantConversation.create({
          data: { userId, channel: 'WEB', status: 'ACTIVE' },
        });

    if (!conversation) {
      throw new NotFoundException('Conversation not found');
    }
    if (conversation.userId !== userId) {
      throw new ForbiddenException('You do not own this conversation');
    }

    await this.prisma.assistantMessage.create({
      data: {
        conversationId: conversation.id,
        role: 'USER',
        content: dto.message,
      },
    });

    const lower = dto.message.toLowerCase();

    // Guardrail 1: Escalate complaints, refund requests, or explicit human requests
    if (ESCALATION_KEYWORDS.some((kw) => lower.includes(kw))) {
      await this.prisma.assistantConversation.update({
        where: { id: conversation.id },
        data: { status: 'ESCALATED' },
      });

      const reply =
        'I understand this needs personal attention. I have escalated your conversation to a human Support Agent who can help with refunds, disputes, or complaints.';
      await this.logAssistantReply(conversation.id, reply, []);

      return {
        conversationId: conversation.id,
        status: 'ESCALATED',
        escalated: true,
        reply,
        providers: [],
        bookingDraft: null,
      };
    }

    // Step 1: Intent extraction (category + preferred date)
    const matchedCategory = CATEGORY_KEYWORDS.find((c) =>
      c.keywords.some((kw) => lower.includes(kw)),
    );

    if (!matchedCategory) {
      const reply =
        'I can help you book an Electrician, Plumber, Home Cleaning, or AC & Appliance Repair. What service do you need and when?';
      await this.logAssistantReply(conversation.id, reply, []);
      return {
        conversationId: conversation.id,
        status: conversation.status,
        escalated: false,
        reply,
        providers: [],
        bookingDraft: null,
      };
    }

    // Step 2: Slot filling for location (use provided lat/lng or customer's default address)
    let lat = dto.latitude;
    let lng = dto.longitude;

    if (lat === undefined || lng === undefined) {
      const customer = await this.prisma.customerProfile.findUnique({
        where: { userId },
        include: { addresses: { orderBy: { isDefault: 'desc' }, take: 1 } },
      });
      if (customer?.addresses[0]) {
        lat = customer.addresses[0].latitude;
        lng = customer.addresses[0].longitude;
      }
    }

    if (lat === undefined || lng === undefined) {
      const reply = `Got it — you need ${matchedCategory.slug} help! Please share your location (or save a default address) and preferred time window so I can check nearby verified providers.`;
      await this.logAssistantReply(conversation.id, reply, []);
      return {
        conversationId: conversation.id,
        status: conversation.status,
        escalated: false,
        reply,
        providers: [],
        bookingDraft: null,
      };
    }

    // Step 3: Approved tool calls (never invent providers or prices)
    const targetSlot = this.extractScheduledAt(lower);
    const toolTrace: Array<{ tool: string; args: Record<string, unknown> }> = [];

    toolTrace.push({
      tool: 'search_providers',
      args: { categorySlug: matchedCategory.slug, lat, lng },
    });
    const topProviders = await this.tools.searchProviders(
      matchedCategory.slug,
      lat,
      lng,
    );

    if (topProviders.length === 0) {
      const reply = `I couldn't find any verified ${matchedCategory.slug} providers covering your area right now. Would you like me to connect you with a support agent?`;
      await this.logAssistantReply(conversation.id, reply, toolTrace);
      return {
        conversationId: conversation.id,
        status: conversation.status,
        escalated: false,
        reply,
        providers: [],
        bookingDraft: null,
      };
    }

    // Enrich top 2-3 providers using get_pricing & check_availability
    const enriched = await Promise.all(
      topProviders.map(async (p) => {
        toolTrace.push({ tool: 'get_pricing', args: { providerId: p.providerId } });
        toolTrace.push({
          tool: 'check_availability',
          args: { providerId: p.providerId, slot: targetSlot },
        });
        const [pricing, availability] = await Promise.all([
          this.tools.getPricing(p.providerId),
          this.tools.checkAvailability(p.providerId, targetSlot),
        ]);
        const matchingService =
          pricing.find((s) => s.categorySlug === matchedCategory.slug) ??
          pricing[0];
        return {
          ...p,
          recommendedService: matchingService ?? null,
          available: availability.available,
          slot: targetSlot,
        };
      }),
    );

    // Step 4: Prepare a booking draft for the top available provider (requires explicit confirmation!)
    const best = enriched.find((p) => p.available && p.recommendedService) ?? enriched[0];
    let bookingDraft: Awaited<
      ReturnType<AssistantToolsService['createBookingDraft']>
    > = null;
    if (best?.recommendedService) {
      toolTrace.push({
        tool: 'create_booking_draft',
        args: {
          providerId: best.providerId,
          serviceId: best.recommendedService.serviceId,
          scheduledAt: targetSlot,
        },
      });
      bookingDraft = await this.tools.createBookingDraft({
        userId,
        providerId: best.providerId,
        serviceId: best.recommendedService.serviceId,
        scheduledAt: targetSlot,
      });
    }

    const summaryLines = enriched.map(
      (p, idx) =>
        `${idx + 1}. ${p.businessName} (★ ${p.ratingAvg.toFixed(1)}, ${(p.distanceMeters / 1000).toFixed(1)} km away, ₹${((p.recommendedService?.pricePaise ?? p.minPricePaise) / 100).toFixed(0)})`,
    );

    const reply = `Here are the top verified ${matchedCategory.slug} providers near you for ${new Date(targetSlot).toLocaleDateString()}:\n${summaryLines.join('\n')}\n\nPlease confirm if you'd like me to create the booking draft with ${best.businessName}.`;

    await this.logAssistantReply(conversation.id, reply, toolTrace);

    return {
      conversationId: conversation.id,
      status: conversation.status,
      escalated: false,
      reply,
      providers: enriched,
      bookingDraft,
    };
  }

  async confirmDraft(userId: string, dto: ConfirmBookingDraftDto) {
    const conversation = await this.prisma.assistantConversation.findUnique({
      where: { id: dto.conversationId },
    });
    if (!conversation || conversation.userId !== userId) {
      throw new ForbiddenException('Conversation not found or unauthorized');
    }

    const booking = await this.bookingsService.createBooking(userId, {
      providerId: dto.providerId,
      serviceId: dto.serviceId,
      addressId: dto.addressId,
      scheduledAt: dto.scheduledAt,
      notes: dto.notes ?? 'Booked via ServiceHub AI Assistant',
    });

    await this.prisma.assistantConversation.update({
      where: { id: conversation.id },
      data: { status: 'COMPLETED' },
    });

    await this.logAssistantReply(
      conversation.id,
      `Booking ${booking?.id} created and sent to provider!`,
      [],
    );

    return booking;
  }

  async getConversation(conversationId: string, userId: string) {
    const conv = await this.prisma.assistantConversation.findUnique({
      where: { id: conversationId },
      include: { messages: { orderBy: { createdAt: 'asc' } } },
    });
    if (!conv || conv.userId !== userId) {
      throw new ForbiddenException('Conversation not found or unauthorized');
    }
    return conv;
  }

  private extractScheduledAt(text: string): string {
    const date = new Date();
    if (text.includes('tomorrow')) {
      date.setDate(date.getDate() + 1);
    } else {
      date.setDate(date.getDate() + 1);
    }
    date.setHours(10, 0, 0, 0);
    return date.toISOString();
  }

  private async logAssistantReply(
    conversationId: string,
    content: string,
    toolCalls: Array<{ tool: string; args: Record<string, unknown> }>,
  ) {
    await this.prisma.assistantMessage.create({
      data: {
        conversationId,
        role: 'ASSISTANT',
        content,
        toolCalls: toolCalls as unknown as Prisma.InputJsonValue,
      },
    });
  }
}
