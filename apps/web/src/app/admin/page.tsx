'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { apiFetch, formatInr, getStoredAuth } from '@/lib/api';

interface Analytics {
  gmvPaise: number;
  commissionPaise: number;
  providerEarningsPaise: number;
  takeRatePct: number;
  totalBookings: number;
  completedBookings: number;
  cancelledBookings: number;
  cancellationRatePct: number;
  verifiedProviders: number;
  pendingProviders: number;
  totalCustomers: number;
  openDisputes: number;
}

interface PendingProvider {
  id: string;
  businessName: string;
  city: string;
  user: { phone: string; name: string | null };
  documents: Array<{ id: string; docType: string; fileUrl: string }>;
}

interface DisputeItem {
  id: string;
  bookingId: string;
  raisedBy: string;
  reason: string;
  status: string;
  resolution: string | null;
  booking: {
    totalAmountPaise: number;
    service: { name: string };
    provider: { businessName: string };
  };
}

export default function AdminDashboardPage() {
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [pending, setPending] = useState<PendingProvider[]>([]);
  const [disputes, setDisputes] = useState<DisputeItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [unauthorized, setUnauthorized] = useState(false);

  async function loadAll() {
    setError(null);
    try {
      const [stats, pend, disp] = await Promise.all([
        apiFetch<Analytics>('/admin/analytics'),
        apiFetch<PendingProvider[]>('/providers/admin/pending'),
        apiFetch<DisputeItem[]>('/admin/disputes'),
      ]);
      setAnalytics(stats);
      setPending(pend);
      setDisputes(disp);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  useEffect(() => {
    const { user } = getStoredAuth();
    if (!user || (user.role !== 'ADMIN' && user.role !== 'SUPPORT')) {
      setUnauthorized(true);
      return;
    }
    loadAll();
  }, []);

  async function handleVerify(providerId: string, status: 'VERIFIED' | 'REJECTED') {
    try {
      await apiFetch(`/providers/admin/${providerId}/verify`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      await loadAll();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function handleResolve(disputeId: string, issueRefund: boolean) {
    try {
      await apiFetch(`/admin/disputes/${disputeId}/resolve`, {
        method: 'PATCH',
        body: JSON.stringify({
          resolution: issueRefund ? 'Refund issued to customer' : 'Resolved without refund',
          issueRefund,
        }),
      });
      await loadAll();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  if (unauthorized) {
    return (
      <main style={{ maxWidth: 800, margin: '3rem auto', padding: '0 1.5rem' }}>
        <h1 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: '0.5rem' }}>
          Admin &amp; Ops Console
        </h1>
        <p style={{ color: '#475569', marginBottom: '1rem' }}>
          Sign in with an <strong>ADMIN</strong> or <strong>SUPPORT</strong> account to view
          revenue analytics, provider verification queue, and disputes.
        </p>
        <Link href="/login" style={{ color: '#2563eb', fontWeight: 600 }}>
          Go to Login →
        </Link>
      </main>
    );
  }

  return (
    <main style={{ maxWidth: 1040, margin: '0 auto', padding: '2.5rem 1.5rem' }}>
      <h1 style={{ fontSize: '1.85rem', fontWeight: 700, marginBottom: '0.4rem' }}>
        Admin &amp; Ops Console
      </h1>
      <p style={{ color: '#475569', marginBottom: '1.75rem' }}>
        Monitor GMV, take rate, provider KYC queue, and customer disputes.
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

      {analytics && (
        <section
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
            gap: '1rem',
            marginBottom: '2.25rem',
          }}
        >
          <KpiCard label="GMV" value={formatInr(analytics.gmvPaise)} />
          <KpiCard
            label="Platform Commission"
            value={`${formatInr(analytics.commissionPaise)} (${analytics.takeRatePct}%)`}
          />
          <KpiCard
            label="Bookings (Completed / Total)"
            value={`${analytics.completedBookings} / ${analytics.totalBookings}`}
          />
          <KpiCard
            label="Verified Providers"
            value={`${analytics.verifiedProviders} (${analytics.pendingProviders} pending)`}
          />
        </section>
      )}

      <section style={{ marginBottom: '2.25rem' }}>
        <h2 style={{ fontSize: '1.2rem', fontWeight: 700, marginBottom: '0.75rem' }}>
          Provider Verification Queue ({pending.length})
        </h2>
        {pending.length === 0 ? (
          <p style={{ color: '#64748b' }}>No providers awaiting verification.</p>
        ) : (
          <div style={{ display: 'grid', gap: '0.85rem' }}>
            {pending.map((p) => (
              <div key={p.id} style={rowCardStyle}>
                <div>
                  <strong>{p.businessName}</strong> ({p.city}) — {p.user.phone}
                  <div style={{ fontSize: '0.82rem', color: '#64748b' }}>
                    Documents submitted: {p.documents.length}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <button onClick={() => handleVerify(p.id, 'VERIFIED')} style={btnApprove}>
                    Approve
                  </button>
                  <button onClick={() => handleVerify(p.id, 'REJECTED')} style={btnSecondary}>
                    Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 style={{ fontSize: '1.2rem', fontWeight: 700, marginBottom: '0.75rem' }}>
          Disputes ({disputes.length})
        </h2>
        {disputes.length === 0 ? (
          <p style={{ color: '#64748b' }}>No disputes raised.</p>
        ) : (
          <div style={{ display: 'grid', gap: '0.85rem' }}>
            {disputes.map((d) => (
              <div key={d.id} style={rowCardStyle}>
                <div>
                  <strong>{d.booking.service.name}</strong> — {d.booking.provider.businessName} (
                  {formatInr(d.booking.totalAmountPaise)})
                  <div style={{ fontSize: '0.84rem', color: '#475569' }}>
                    Status: <strong>{d.status}</strong> • Raised by {d.raisedBy}: {d.reason}
                  </div>
                </div>
                {d.status === 'OPEN' && (
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <button onClick={() => handleResolve(d.id, true)} style={btnApprove}>
                      Resolve &amp; Refund
                    </button>
                    <button onClick={() => handleResolve(d.id, false)} style={btnSecondary}>
                      Close
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}

function KpiCard({ label, value }: { label: string; value: string }) {
  return (
    <div
      style={{
        background: '#ffffff',
        border: '1px solid #e2e8f0',
        borderRadius: '12px',
        padding: '1.15rem',
      }}
    >
      <div style={{ fontSize: '0.8rem', color: '#64748b', marginBottom: '0.25rem' }}>{label}</div>
      <div style={{ fontSize: '1.3rem', fontWeight: 700, color: '#0f172a' }}>{value}</div>
    </div>
  );
}

const rowCardStyle: React.CSSProperties = {
  background: '#ffffff',
  border: '1px solid #e2e8f0',
  borderRadius: '12px',
  padding: '1rem 1.25rem',
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  gap: '1rem',
  flexWrap: 'wrap',
};

const btnApprove: React.CSSProperties = {
  background: '#16a34a',
  color: '#ffffff',
  border: 'none',
  borderRadius: '8px',
  padding: '0.45rem 0.85rem',
  fontSize: '0.84rem',
  fontWeight: 600,
  cursor: 'pointer',
};

const btnSecondary: React.CSSProperties = {
  background: '#f1f5f9',
  color: '#334155',
  border: '1px solid #cbd5e1',
  borderRadius: '8px',
  padding: '0.45rem 0.85rem',
  fontSize: '0.84rem',
  cursor: 'pointer',
};
