'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  AddressItem,
  apiFetch,
  CategoryItem,
  formatInr,
  getStoredAuth,
  ProviderSearchResult,
} from '@/lib/api';

export default function HomePage() {
  const router = useRouter();
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [selectedSlug, setSelectedSlug] = useState<string>('');
  const [lat, setLat] = useState('12.9716');
  const [lng, setLng] = useState('77.5946');
  const [providers, setProviders] = useState<ProviderSearchResult[]>([]);
  const [loadingSearch, setLoadingSearch] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  // Quick booking modal state
  const [bookingProvider, setBookingProvider] =
    useState<ProviderSearchResult | null>(null);
  const [addresses, setAddresses] = useState<AddressItem[]>([]);
  const [selectedServiceId, setSelectedServiceId] = useState('');
  const [selectedAddressId, setSelectedAddressId] = useState('');
  const [notes, setNotes] = useState('');
  const [bookingMsg, setBookingMsg] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<CategoryItem[]>('/catalog/categories')
      .then((data) => {
        setCategories(data);
        if (data[0]?.services[0]) {
          setSelectedServiceId(data[0].services[0].id);
        }
      })
      .catch((err) => setApiError((err as Error).message));
  }, []);

  async function runGeoSearch(slug = selectedSlug) {
    setLoadingSearch(true);
    setApiError(null);
    try {
      const qs = new URLSearchParams({ lat, lng });
      if (slug) qs.set('categorySlug', slug);
      const data = await apiFetch<ProviderSearchResult[]>(
        `/providers/search?${qs.toString()}`,
      );
      setProviders(data);
    } catch (err) {
      setApiError((err as Error).message);
    } finally {
      setLoadingSearch(false);
    }
  }

  useEffect(() => {
    runGeoSearch('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function openBookingModal(provider: ProviderSearchResult) {
    const { user } = getStoredAuth();
    if (!user) {
      router.push('/login');
      return;
    }
    setBookingMsg(null);
    setBookingProvider(provider);
    try {
      let addrList = await apiFetch<AddressItem[]>('/users/me/addresses');
      if (addrList.length === 0) {
        const created = await apiFetch<AddressItem>('/users/me/addresses', {
          method: 'POST',
          body: JSON.stringify({
            label: 'Home',
            line1: '12 MG Road',
            city: 'Bengaluru',
            pincode: '560001',
            latitude: Number(lat),
            longitude: Number(lng),
            isDefault: true,
          }),
        });
        addrList = [created];
      }
      setAddresses(addrList);
      setSelectedAddressId(addrList[0].id);
    } catch (err) {
      setBookingMsg((err as Error).message);
    }
  }

  async function handleCreateBooking(e: React.FormEvent) {
    e.preventDefault();
    if (!bookingProvider) return;
    setBookingMsg(null);
    try {
      const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
      await apiFetch('/bookings', {
        method: 'POST',
        body: JSON.stringify({
          providerId: bookingProvider.providerId,
          serviceId: selectedServiceId,
          addressId: selectedAddressId,
          scheduledAt: tomorrow,
          notes,
        }),
      });
      setBookingProvider(null);
      router.push('/bookings');
    } catch (err) {
      setBookingMsg((err as Error).message);
    }
  }

  const allServices = categories.flatMap((c) =>
    c.services.map((s) => ({ ...s, categoryName: c.name })),
  );

  return (
    <main style={{ maxWidth: 1040, margin: '0 auto', padding: '2.5rem 1.5rem' }}>
      <header style={{ marginBottom: '2rem' }}>
        <h1 style={{ fontSize: '2rem', fontWeight: 700, marginBottom: '0.4rem' }}>
          Book Verified Local Professionals
        </h1>
        <p style={{ color: '#475569' }}>
          Live PostGIS geo-search, category catalog, and instant booking connected to your NestJS
          API.
        </p>
      </header>

      {apiError && (
        <div
          style={{
            background: '#fef2f2',
            border: '1px solid #fecaca',
            color: '#b91c1c',
            padding: '0.75rem 1rem',
            borderRadius: '8px',
            marginBottom: '1.5rem',
            fontSize: '0.9rem',
          }}
        >
          API Error: {apiError} (Make sure <code>npm run dev:api</code> is running on port 4000)
        </div>
      )}

      {/* Categories */}
      <section style={{ marginBottom: '2rem' }}>
        <h2 style={{ fontSize: '1.15rem', fontWeight: 600, marginBottom: '0.75rem' }}>
          1. Choose a Category
        </h2>
        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
          <button
            onClick={() => {
              setSelectedSlug('');
              runGeoSearch('');
            }}
            style={chipStyle(selectedSlug === '')}
          >
            All Categories
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              onClick={() => {
                setSelectedSlug(cat.slug);
                runGeoSearch(cat.slug);
              }}
              style={chipStyle(selectedSlug === cat.slug)}
            >
              {cat.name} ({cat.services.length})
            </button>
          ))}
        </div>
      </section>

      {/* Geo-search controls */}
      <section
        style={{
          background: '#ffffff',
          border: '1px solid #e2e8f0',
          borderRadius: '12px',
          padding: '1.25rem',
          marginBottom: '2rem',
          display: 'flex',
          gap: '1rem',
          alignItems: 'flex-end',
          flexWrap: 'wrap',
        }}
      >
        <label style={{ display: 'grid', gap: '0.25rem', fontSize: '0.82rem', fontWeight: 600 }}>
          Latitude (MG Road: 12.9716)
          <input
            value={lat}
            onChange={(e) => setLat(e.target.value)}
            style={smallInputStyle}
          />
        </label>
        <label style={{ display: 'grid', gap: '0.25rem', fontSize: '0.82rem', fontWeight: 600 }}>
          Longitude (MG Road: 77.5946)
          <input
            value={lng}
            onChange={(e) => setLng(e.target.value)}
            style={smallInputStyle}
          />
        </label>
        <button
          onClick={() => runGeoSearch(selectedSlug)}
          disabled={loadingSearch}
          style={{
            background: '#2563eb',
            color: '#ffffff',
            border: 'none',
            borderRadius: '8px',
            padding: '0.55rem 1.1rem',
            fontWeight: 600,
            cursor: 'pointer',
          }}
        >
          {loadingSearch ? 'Searching...' : 'Search Nearby Providers'}
        </button>
      </section>

      {/* Provider results */}
      <section>
        <h2 style={{ fontSize: '1.15rem', fontWeight: 600, marginBottom: '0.75rem' }}>
          2. Verified Providers Near You ({providers.length})
        </h2>

        {providers.length === 0 ? (
          <p style={{ color: '#64748b' }}>No verified providers found in this radius.</p>
        ) : (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))',
              gap: '1.25rem',
            }}
          >
            {providers.map((p) => (
              <div
                key={p.providerId}
                style={{
                  background: '#ffffff',
                  border: '1px solid #e2e8f0',
                  borderRadius: '12px',
                  padding: '1.35rem',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: '1rem',
                }}
              >
                <div>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginBottom: '0.35rem',
                    }}
                  >
                    <h3 style={{ fontSize: '1.1rem', fontWeight: 700 }}>{p.businessName}</h3>
                    <span style={{ fontSize: '0.85rem', fontWeight: 600, color: '#d97706' }}>
                      ★ {p.ratingAvg.toFixed(1)} ({p.ratingCount})
                    </span>
                  </div>
                  <p style={{ fontSize: '0.88rem', color: '#475569', marginBottom: '0.75rem' }}>
                    {p.bio ?? p.city}
                  </p>
                  <div style={{ fontSize: '0.84rem', color: '#334155', display: 'grid', gap: '0.2rem' }}>
                    <span>Distance: {(p.distanceMeters / 1000).toFixed(2)} km away</span>
                    <span>Starting from: {formatInr(p.minPricePaise)}</span>
                  </div>
                </div>

                <button
                  onClick={() => openBookingModal(p)}
                  style={{
                    background: '#0f172a',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: '8px',
                    padding: '0.6rem 1rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  Book Provider
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Booking Modal */}
      {bookingProvider && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.45)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1rem',
          }}
        >
          <div
            style={{
              background: '#ffffff',
              borderRadius: '12px',
              padding: '1.5rem',
              width: '100%',
              maxWidth: 460,
            }}
          >
            <h3 style={{ fontSize: '1.2rem', fontWeight: 700, marginBottom: '0.5rem' }}>
              Book {bookingProvider.businessName}
            </h3>
            {bookingMsg && (
              <p style={{ color: '#b91c1c', fontSize: '0.85rem', marginBottom: '0.75rem' }}>
                {bookingMsg}
              </p>
            )}
            <form onSubmit={handleCreateBooking} style={{ display: 'grid', gap: '0.9rem' }}>
              <label style={{ display: 'grid', gap: '0.25rem', fontSize: '0.85rem', fontWeight: 600 }}>
                Service
                <select
                  value={selectedServiceId}
                  onChange={(e) => setSelectedServiceId(e.target.value)}
                  style={smallInputStyle}
                >
                  {allServices.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.categoryName} — {s.name} ({formatInr(s.basePricePaise)})
                    </option>
                  ))}
                </select>
              </label>

              <label style={{ display: 'grid', gap: '0.25rem', fontSize: '0.85rem', fontWeight: 600 }}>
                Address
                <select
                  value={selectedAddressId}
                  onChange={(e) => setSelectedAddressId(e.target.value)}
                  style={smallInputStyle}
                >
                  {addresses.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.label}: {a.line1}, {a.city}
                    </option>
                  ))}
                </select>
              </label>

              <label style={{ display: 'grid', gap: '0.25rem', fontSize: '0.85rem', fontWeight: 600 }}>
                Notes (optional)
                <input
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Describe the issue..."
                  style={smallInputStyle}
                />
              </label>

              <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  onClick={() => setBookingProvider(null)}
                  style={{
                    background: '#f1f5f9',
                    border: '1px solid #cbd5e1',
                    borderRadius: '8px',
                    padding: '0.55rem 1rem',
                    cursor: 'pointer',
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  style={{
                    background: '#2563eb',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: '8px',
                    padding: '0.55rem 1rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  Confirm Request
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}

function chipStyle(active: boolean): React.CSSProperties {
  return {
    padding: '0.45rem 0.9rem',
    borderRadius: '999px',
    border: active ? '1px solid #2563eb' : '1px solid #cbd5e1',
    background: active ? '#eff6ff' : '#ffffff',
    color: active ? '#1d4ed8' : '#334155',
    fontWeight: 600,
    fontSize: '0.85rem',
    cursor: 'pointer',
  };
}

const smallInputStyle: React.CSSProperties = {
  padding: '0.5rem 0.7rem',
  border: '1px solid #cbd5e1',
  borderRadius: '8px',
  fontSize: '0.9rem',
};
