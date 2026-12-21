'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import {
  apiFetch,
  BookingItem,
  formatInr,
  getStoredAuth,
} from '@/lib/api';

export default function ProviderDashboardPage() {
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [roleError, setRoleError] = useState(false);

  async function loadBookings() {
    setLoading(true);
    setError(null);
    try {
      const data = await apiFetch<BookingItem[]>('/bookings');
      setBookings(data);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const { user } = getStoredAuth();
    if (!user || user.role !== 'PROVIDER') {
      setRoleError(true);
      setLoading(false);
      return;
    }
    loadBookings();
  }, []);

  async function transition(bookingId: string, targetStatus: string) {
    setError(null);
    try {
      await apiFetch(`/bookings/${bookingId}/transition`, {
        method: 'PATCH',
        body: JSON.stringify({ targetStatus }),
      });
      await loadBookings();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  if (roleError) {
    return (
      <main style={{ maxWidth: 800, margin: '3rem auto', padding: '0 1.5rem' }}>
        <h1 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: '0.5rem' }}>
          Provider Portal
        </h1>
        <p style={{ color: '#475569', marginBottom: '1rem' }}>
          Sign in as a <strong>PROVIDER</strong> (for example seeded provider{' '}
          <code>+919900112233</code>) to manage incoming bookings.
        </p>
        <Link href="/login" style={{ color: '#2563eb', fontWeight: 600 }}>
          Sign in as Provider →
        </Link>
      </main>
    );
  }

  return (
    <main style={{ maxWidth: 920, margin: '0 auto', padding: '2.5rem 1.5rem' }}>
      <h1 style={{ fontSize: '1.75rem', fontWeight: 700, marginBottom: '0.5rem' }}>
        Provider Job Queue
      </h1>
      <p style={{ color: '#475569', marginBottom: '1.5rem' }}>
        Accept or reject incoming requests and update job progress in real time.
      </p>

      {error && (
        <div
          style={{
            background: '#fef2f2',
            border: '1px solid #fecaca',
            color: '#b91c1c',
            padding: '0.75rem 1rem',
            borderRadius: '8px',
            marginBottom: '1.25rem',
          }}
        >
          {error}
        </div>
      )}

      {loading ? (
        <p>Loading jobs...</p>
      ) : bookings.length === 0 ? (
        <p style={{ color: '#64748b' }}>No incoming bookings yet.</p>
      ) : (
        <div style={{ display: 'grid', gap: '1rem' }}>
          {bookings.map((b) => (
            <div
              key={b.id}
              style={{
                background: '#ffffff',
                border: '1px solid #e2e8f0',
                borderRadius: '12px',
                padding: '1.25rem',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '1rem',
                flexWrap: 'wrap',
              }}
            >
              <div>
                <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'center', marginBottom: '0.3rem' }}>
                  <strong>{b.service?.name ?? 'Service'}</strong>
                  <span style={badgeStyle}>{b.status}</span>
                </div>
                <div style={{ fontSize: '0.86rem', color: '#475569' }}>
                  Your Earning: <strong>{formatInr(b.providerEarningPaise)}</strong> •{' '}
                  {b.address ? `${b.address.line1}, ${b.address.city}` : ''}
                </div>
                <div style={{ fontSize: '0.8rem', color: '#64748b', marginTop: '0.2rem' }}>
                  Scheduled: {new Date(b.scheduledAt).toLocaleString()}
                </div>
              </div>

              <div style={{ display: 'flex', gap: '0.5rem' }}>
                {b.status === 'REQUESTED' && (
                  <>
                    <button
                      onClick={() => transition(b.id, 'PROVIDER_ACCEPTED')}
                      style={btnPrimary}
                    >
                      Accept
                    </button>
                    <button
                      onClick={() => transition(b.id, 'REJECTED')}
                      style={btnSecondary}
                    >
                      Reject
                    </button>
                  </>
                )}
                {b.status === 'CONFIRMED' && (
                  <button
                    onClick={() => transition(b.id, 'PROVIDER_EN_ROUTE')}
                    style={btnPrimary}
                  >
                    Mark En Route
                  </button>
                )}
                {b.status === 'PROVIDER_EN_ROUTE' && (
                  <button
                    onClick={() => transition(b.id, 'IN_PROGRESS')}
                    style={btnPrimary}
                  >
                    Start Job
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </main>
  );
}

const badgeStyle: React.CSSProperties = {
  fontSize: '0.72rem',
  fontWeight: 700,
  background: '#f1f5f9',
  color: '#0f172a',
  padding: '0.2rem 0.55rem',
  borderRadius: '999px',
};

const btnPrimary: React.CSSProperties = {
  background: '#2563eb',
  color: '#ffffff',
  border: 'none',
  borderRadius: '8px',
  padding: '0.5rem 0.9rem',
  fontSize: '0.85rem',
  fontWeight: 600,
  cursor: 'pointer',
};

const btnSecondary: React.CSSProperties = {
  background: '#f1f5f9',
  color: '#334155',
  border: '1px solid #cbd5e1',
  borderRadius: '8px',
  padding: '0.5rem 0.9rem',
  fontSize: '0.85rem',
  cursor: 'pointer',
};
