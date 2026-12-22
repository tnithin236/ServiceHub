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
        'Split AC Foam-Jet Service',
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
  }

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
