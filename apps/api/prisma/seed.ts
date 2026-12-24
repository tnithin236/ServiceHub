import { PrismaClient, UserRole, VerificationStatus } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding ServiceHub catalog & sample providers...');

  const categoriesData = [
    {
      name: 'Electrician',
      slug: 'electrician',
      description: 'Fan repair, switchboard fixes, wiring & appliance points',
      commissionPct: 15,
      services: [
        { name: 'Ceiling Fan Repair / Installation', basePricePaise: 29900, unit: 'per_unit' },
        { name: 'Switchboard & Socket Repair', basePricePaise: 24900, unit: 'per_point' },
        { name: 'MCB / Fuse Inspection', basePricePaise: 39900, unit: 'per_visit' },
      ],
    },
    {
      name: 'Plumber',
      slug: 'plumber',
      description: 'Tap & mixer repair, leak detection, sink & drain unclogging',
      commissionPct: 15,
      services: [
        { name: 'Tap / Mixer Repair & Replacement', basePricePaise: 24900, unit: 'per_unit' },
        { name: 'Pipe Leakage Fix', basePricePaise: 39900, unit: 'per_visit' },
        { name: 'Washbasin / Sink Unclogging', basePricePaise: 34900, unit: 'per_visit' },
      ],
    },
    {
      name: 'Home Cleaning',
      slug: 'home-cleaning',
      description: 'Deep cleaning for bathrooms, kitchens, and full apartments',
      commissionPct: 18,
      services: [
        { name: 'Bathroom Deep Cleaning', basePricePaise: 59900, unit: 'per_bathroom' },
        { name: 'Kitchen Deep Cleaning', basePricePaise: 79900, unit: 'per_kitchen' },
        { name: '2BHK Full Home Deep Clean', basePricePaise: 249900, unit: 'per_home' },
      ],
    },
    {
      name: 'AC & Appliance Repair',
      slug: 'ac-appliance-repair',
      description: 'AC servicing, gas refill, washing machine & fridge repair',
      commissionPct: 15,
      services: [
        { name: 'Split AC Foam-Jet Service', basePricePaise: 59900, unit: 'per_unit' },
        { name: 'AC Gas Refill & Checkup', basePricePaise: 199900, unit: 'per_unit' },
        { name: 'Washing Machine Checkup', basePricePaise: 34900, unit: 'per_visit' },
      ],
    },
  ];

  const createdServices: Record<string, string> = {};

  for (const cat of categoriesData) {
    const category = await prisma.category.upsert({
      where: { slug: cat.slug },
      update: { name: cat.name, description: cat.description },
      create: {
        name: cat.name,
        slug: cat.slug,
        description: cat.description,
      },
    });

    const existingRule = await prisma.commissionRule.findFirst({
      where: { categoryId: category.id },
    });
    if (!existingRule) {
      await prisma.commissionRule.create({
        data: {
          categoryId: category.id,
          percentage: cat.commissionPct,
        },
      });
    }

    for (const svc of cat.services) {
      const existingSvc = await prisma.service.findFirst({
        where: { categoryId: category.id, name: svc.name },
      });
      const service =
        existingSvc ??
        (await prisma.service.create({
          data: {
            categoryId: category.id,
            name: svc.name,
            basePricePaise: svc.basePricePaise,
            unit: svc.unit,
          },
        }));
      createdServices[svc.name] = service.id;
    }
  }

  // Seed 2 sample verified providers in Bengaluru (Indiranagar & Koramangala)
  const sampleProviders = [
    {
      phone: '+919900112233',
      name: 'Ramesh Kumar',
      businessName: 'SparkFix Electricals',
      bio: '10+ years certified residential electrician in East Bengaluru.',
      city: 'Bengaluru',
      latitude: 12.9784,
      longitude: 77.6408, // Indiranagar
      serviceRadiusKm: 10,
      ratingAvg: 4.8,
      ratingCount: 42,
      serviceNames: [
        'Ceiling Fan Repair / Installation',
        'Switchboard & Socket Repair',
        'MCB / Fuse Inspection',
      ],
    },
    {
      phone: '+919900445566',
      name: 'Suresh Gowda',
      businessName: 'FlowPro Plumbing & AC',
      bio: 'Fast plumbing and AC maintenance across South & Central Bengaluru.',
      city: 'Bengaluru',
      latitude: 12.9352,
      longitude: 77.6245, // Koramangala
      serviceRadiusKm: 12,
      ratingAvg: 4.6,
      ratingCount: 28,
      serviceNames: [
        'Tap / Mixer Repair & Replacement',
        'Pipe Leakage Fix',
        'Washbasin / Sink Unclogging',
        'Split AC Foam-Jet Service',
      ],
    },
    {
      phone: '+919900778899',
      name: 'Lakshmi Devi',
      businessName: 'Sparkle Home Care',
      bio: 'Eco-friendly deep cleaning for bathrooms, kitchens, and 2BHK homes.',
      city: 'Bengaluru',
      latitude: 12.9121,
      longitude: 77.6446, // HSR Layout
      serviceRadiusKm: 15,
      ratingAvg: 4.9,
      ratingCount: 64,
      isFeatured: true,
      serviceNames: [
        'Bathroom Deep Cleaning',
        'Kitchen Deep Cleaning',
        '2BHK Full Home Deep Clean',
      ],
    },
    {
      phone: '+919900223344',
      name: 'Arun Verma',
      businessName: 'CoolBreeze AC Experts',
      bio: 'Certified split & window AC servicing, gas refill, and washing machine repair.',
      city: 'Bengaluru',
      latitude: 12.9308,
      longitude: 77.5838, // Jayanagar
      serviceRadiusKm: 12,
      ratingAvg: 4.8,
      ratingCount: 51,
      serviceNames: [
        'Split AC Foam-Jet Service',
        'AC Gas Refill & Checkup',
        'Washing Machine Checkup',
      ],
    },
    {
      phone: '+919900334455',
      name: 'Manoj Nair',
      businessName: 'VoltCraft Home Services',
      bio: 'Licensed residential wiring, MCB, switchboard, and fan installation.',
      city: 'Bengaluru',
      latitude: 13.0031,
      longitude: 77.5643, // Malleshwaram
      serviceRadiusKm: 12,
      ratingAvg: 4.7,
      ratingCount: 33,
      serviceNames: [
        'Ceiling Fan Repair / Installation',
        'Switchboard & Socket Repair',
        'MCB / Fuse Inspection',
      ],
    },
    {
      phone: '+919900556677',
      name: 'Karthik Reddy',
      businessName: 'AquaFix Plumbers',
      bio: '24/7 emergency leak repair, tap replacement, and drain unclogging.',
      city: 'Bengaluru',
      latitude: 12.9817,
      longitude: 77.6285, // Ulsoor
      serviceRadiusKm: 10,
      ratingAvg: 4.5,
      ratingCount: 19,
      serviceNames: [
        'Tap / Mixer Repair & Replacement',
        'Pipe Leakage Fix',
        'Washbasin / Sink Unclogging',
      ],
    },
  ];

  for (const p of sampleProviders) {
    const user = await prisma.user.upsert({
      where: { phone: p.phone },
      update: { name: p.name, role: UserRole.PROVIDER },
      create: {
        phone: p.phone,
        name: p.name,
        role: UserRole.PROVIDER,
      },
    });

    const profile = await prisma.providerProfile.upsert({
      where: { userId: user.id },
      update: {
        businessName: p.businessName,
        latitude: p.latitude,
        longitude: p.longitude,
        serviceRadiusKm: p.serviceRadiusKm,
        verificationStatus: VerificationStatus.VERIFIED,
      },
      create: {
        userId: user.id,
        businessName: p.businessName,
        bio: p.bio,
        city: p.city,
        latitude: p.latitude,
        longitude: p.longitude,
        serviceRadiusKm: p.serviceRadiusKm,
        verificationStatus: VerificationStatus.VERIFIED,
        ratingAvg: p.ratingAvg,
        ratingCount: p.ratingCount,
      },
    });

    for (const svcName of p.serviceNames) {
      const serviceId = createdServices[svcName];
      if (!serviceId) continue;
      const svc = await prisma.service.findUnique({ where: { id: serviceId } });
      if (!svc) continue;

      await prisma.providerService.upsert({
        where: {
          providerId_serviceId: {
            providerId: profile.id,
            serviceId,
          },
        },
        update: {},
        create: {
          providerId: profile.id,
          serviceId,
          pricePaise: svc.basePricePaise,
        },
      });
    }

    if ((p as { isFeatured?: boolean }).isFeatured) {
      const existingFeatured = await prisma.featuredListing.findFirst({
        where: { providerId: profile.id, isActive: true },
      });
      if (!existingFeatured) {
        await prisma.featuredListing.create({
          data: {
            providerId: profile.id,
            boostScore: 100,
            endsAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
          },
        });
      }
    }
  }

  // Seed 2 pending providers for the Admin Verification Queue
  const pendingProvidersData = [
    {
      phone: '+919900889900',
      name: 'Vikram Singh',
      businessName: 'RapidSpark Electricals',
      city: 'Bengaluru',
    },
    {
      phone: '+919900990011',
      name: 'Deepa Sharma',
      businessName: 'PureShine Home Cleaners',
      city: 'Bengaluru',
    },
  ];

  for (const pp of pendingProvidersData) {
    const u = await prisma.user.upsert({
      where: { phone: pp.phone },
      update: { name: pp.name, role: UserRole.PROVIDER },
      create: { phone: pp.phone, name: pp.name, role: UserRole.PROVIDER },
    });

    const prof = await prisma.providerProfile.upsert({
      where: { userId: u.id },
      update: {},
      create: {
        userId: u.id,
        businessName: pp.businessName,
        city: pp.city,
        latitude: 12.9716,
        longitude: 77.5946,
        serviceRadiusKm: 10,
        verificationStatus: VerificationStatus.PENDING,
      },
    });

    const docCount = await prisma.verificationDocument.count({
      where: { providerId: prof.id },
    });
    if (docCount === 0) {
      await prisma.verificationDocument.createMany({
        data: [
          { providerId: prof.id, docType: 'AADHAAR', fileUrl: 'https://example.com/aadhaar.pdf' },
          { providerId: prof.id, docType: 'TRADE_LICENSE', fileUrl: 'https://example.com/license.pdf' },
        ],
      });
    }
  }

  // Seed WELCOME10 promo code so checkout promo validation works out of the box
  await prisma.promoCode.upsert({
    where: { code: 'WELCOME10' },
    update: { isActive: true },
    create: {
      code: 'WELCOME10',
      discountPct: 10,
      maxDiscountPaise: 20000,
      minOrderPaise: 10000,
      usageLimit: 1000,
      expiresAt: new Date('2027-12-31T23:59:59Z'),
    },
  });

  await prisma.user.upsert({
    where: { phone: '+919000000001' },
    update: { name: 'Ops Admin', role: UserRole.ADMIN },
    create: {
      phone: '+919000000001',
      name: 'Ops Admin',
      role: UserRole.ADMIN,
    },
  });

  console.log('Seed completed successfully!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
