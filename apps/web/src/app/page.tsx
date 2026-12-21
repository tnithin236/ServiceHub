export default function HomePage() {
  const portals = [
    {
      title: 'Customer Marketplace',
      description:
        'Browse categories (Electrician, Plumber, Cleaning, AC Repair), compare verified providers, book slots, and pay securely.',
      badge: 'Phase 1 MVP',
    },
    {
      title: 'Provider Dashboard',
      description:
        'Manage KYC verification documents, service pricing, working hours, accept/reject bookings, and track payouts.',
      badge: 'Phase 1 MVP',
    },
    {
      title: 'Admin & Ops Console',
      description:
        'Verify provider documents, manage categories and commission rules, monitor bookings, and resolve disputes.',
      badge: 'Phase 1 MVP',
    },
  ];

  return (
    <main style={{ maxWidth: 960, margin: '0 auto', padding: '4rem 1.5rem' }}>
      <header style={{ marginBottom: '3rem' }}>
        <span
          style={{
            display: 'inline-block',
            fontSize: '0.75rem',
            fontWeight: 600,
            textTransform: 'uppercase',
            letterSpacing: '0.08em',
            color: '#2563eb',
            marginBottom: '0.5rem',
          }}
        >
          ServiceHub Platform
        </span>
        <h1 style={{ fontSize: '2.25rem', fontWeight: 700, marginBottom: '0.75rem' }}>
          Multi-Service Booking Marketplace
        </h1>
        <p style={{ color: '#475569', fontSize: '1.05rem', maxWidth: 640 }}>
          Modular monolith architecture powered by NestJS, Prisma, PostgreSQL + PostGIS, Redis, and
          Next.js.
        </p>
      </header>

      <section
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
          gap: '1.25rem',
        }}
      >
        {portals.map((portal) => (
          <div
            key={portal.title}
            style={{
              background: '#ffffff',
              border: '1px solid #e2e8f0',
              borderRadius: '12px',
              padding: '1.5rem',
            }}
          >
            <span
              style={{
                display: 'inline-block',
                fontSize: '0.7rem',
                fontWeight: 600,
                background: '#eff6ff',
                color: '#1d4ed8',
                padding: '0.2rem 0.55rem',
                borderRadius: '999px',
                marginBottom: '0.75rem',
              }}
            >
              {portal.badge}
            </span>
            <h2 style={{ fontSize: '1.15rem', fontWeight: 600, marginBottom: '0.5rem' }}>
              {portal.title}
            </h2>
            <p style={{ color: '#475569', fontSize: '0.92rem' }}>{portal.description}</p>
          </div>
        ))}
      </section>
    </main>
  );
}
