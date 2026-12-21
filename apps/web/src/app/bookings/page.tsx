'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import {
  apiFetch,
  BookingItem,
  formatInr,
  getStoredAuth,
} from '@/lib/api';

export default function BookingsPage() {
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<string | null>(null);
  const [isSignedIn, setIsSignedIn] = useState(true);

  async function loadBookings() {
    setLoading(true);
    try {
      const data = await apiFetch<BookingItem[]>('/bookings');
      setBookings(data);
    } catch (err) {
      setMessage((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const { user } = getStoredAuth();
    if (!user) {
      setIsSignedIn(false);
      setLoading(false);
      return;
    }
    loadBookings();
  }, []);

  async function handlePayMock(bookingId: string) {
    setMessage(null);
    try {
      const order = await apiFetch<{
        razorpayOrderId: string;
        amountPaise: number;
      }>('/payments/orders', {
        method: 'POST',
        body: JSON.stringify({ bookingId }),
      });

      await apiFetch('/payments/webhooks/razorpay', {
        method: 'POST',
        body: JSON.stringify({
          event: 'payment.captured',
          payload: {
            payment: {
              entity: {
                id: `pay_web_${Date.now()}`,
                order_id: order.razorpayOrderId,
                amount: order.amountPaise,
              },
            },
          },
        }),
      });

      setMessage(`Payment captured (${order.razorpayOrderId})! Booking confirmed.`);
      await loadBookings();
    } catch (err) {
      setMessage((err as Error).message);
    }
  }

  async function handleTransition(bookingId: string, targetStatus: string) {
    setMessage(null);
    try {
      await apiFetch(`/bookings/${bookingId}/transition`, {
        method: 'PATCH',
        body: JSON.stringify({ targetStatus }),
      });
      await loadBookings();
    } catch (err) {
      setMessage((err as Error).message);
    }
  }

  if (!isSignedIn) {
    return (
      <main style={{ maxWidth: 800, margin: '3rem auto', padding: '0 1.5rem' }}>
        <p style={{ marginBottom: '1rem' }}>Sign in to view your bookings.</p>
        <Link href="/login" style={{ color: '#2563eb', fontWeight: 600 }}>
          Go to OTP Login →
        </Link>
      </main>
    );
  }

  return (
    <main style={{ maxWidth: 920, margin: '0 auto', padding: '2.5rem 1.5rem' }}>
      <h1 style={{ fontSize: '1.75rem', fontWeight: 700, marginBottom: '0.5rem' }}>
        My Bookings
      </h1>
      <p style={{ color: '#475569', marginBottom: '1.5rem' }}>
        Track booking states, pay via Razorpay Route (mock), and confirm completion.
      </p>

      {message && (
        <div
          style={{
            background: '#eff6ff',
            border: '1px solid #bfdbfe',
            color: '#1e40af',
            padding: '0.75rem 1rem',
            borderRadius: '8px',
            marginBottom: '1.25rem',
            fontSize: '0.9rem',
          }}
        >
          {message}
        </div>
      )}

      {loading ? (
        <p>Loading bookings...</p>
      ) : bookings.length === 0 ? (
        <p style={{ color: '#64748b' }}>
          No bookings yet. <Link href="/">Browse providers</Link> to book your first service.
        </p>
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
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.35rem' }}>
                  <strong>{b.service?.name ?? 'Service'}</strong>
                  <span style={badgeStyle}>{b.status}</span>
                </div>
                <div style={{ fontSize: '0.86rem', color: '#475569' }}>
                  Provider: {b.provider?.businessName ?? 'N/A'} • Total:{' '}
                  <strong>{formatInr(b.totalAmountPaise)}</strong> (Platform fee:{' '}
                  {formatInr(b.commissionPaise)})
                </div>
                <div style={{ fontSize: '0.8rem', color: '#64748b', marginTop: '0.2rem' }}>
                  Scheduled: {new Date(b.scheduledAt).toLocaleString()}
                </div>
              </div>

              <div style={{ display: 'flex', gap: '0.5rem' }}>
                {b.status === 'PROVIDER_ACCEPTED' && (
                  <button
                    onClick={() => handlePayMock(b.id)}
                    style={btnPrimary}
                  >
                    Pay Now (Mock Razorpay)
                  </button>
                )}
                {b.status === 'IN_PROGRESS' && (
                  <button
                    onClick={() => handleTransition(b.id, 'COMPLETED')}
                    style={btnPrimary}
                  >
                    Confirm Completed
                  </button>
                )}
                {b.status === 'REQUESTED' && (
                  <button
                    onClick={() => handleTransition(b.id, 'CANCELLED_BY_CUSTOMER')}
                    style={btnSecondary}
                  >
                    Cancel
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
