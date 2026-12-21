'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { apiFetch, AuthUser, saveAuth } from '@/lib/api';

export default function LoginPage() {
  const router = useRouter();
  const [phone, setPhone] = useState('+919876543210');
  const [role, setRole] = useState<'CUSTOMER' | 'PROVIDER'>('CUSTOMER');
  const [otp, setOtp] = useState('');
  const [devOtp, setDevOtp] = useState<string | null>(null);
  const [step, setStep] = useState<'request' | 'verify'>('request');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleRequestOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiFetch<{ message: string; devOtp?: string }>(
        '/auth/otp/request',
        {
          method: 'POST',
          body: JSON.stringify({ phone, role }),
        },
      );
      setDevOtp(res.devOtp ?? null);
      if (res.devOtp) setOtp(res.devOtp);
      setStep('verify');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiFetch<{
        accessToken: string;
        refreshToken: string;
        user: AuthUser;
      }>('/auth/otp/verify', {
        method: 'POST',
        body: JSON.stringify({ phone, otp, role, deviceInfo: 'ServiceHub-Web' }),
      });
      saveAuth(res.accessToken, res.refreshToken, res.user);
      router.push(res.user.role === 'PROVIDER' ? '/provider' : '/');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main style={{ maxWidth: 440, margin: '3.5rem auto', padding: '0 1.25rem' }}>
      <div style={cardStyle}>
        <h1 style={{ fontSize: '1.45rem', fontWeight: 700, marginBottom: '0.4rem' }}>
          Sign in with OTP
        </h1>
        <p style={{ fontSize: '0.9rem', color: '#475569', marginBottom: '1.25rem' }}>
          Demo accounts: Customer <code>+919876543210</code> or seeded Provider{' '}
          <code>+919900112233</code>.
        </p>

        {error && (
          <div style={errorStyle}>
            {error}
          </div>
        )}

        {step === 'request' ? (
          <form onSubmit={handleRequestOtp} style={{ display: 'grid', gap: '1rem' }}>
            <label style={labelStyle}>
              Phone Number (E.164)
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+919876543210"
                required
                style={inputStyle}
              />
            </label>

            <label style={labelStyle}>
              Account Type
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as 'CUSTOMER' | 'PROVIDER')}
                style={inputStyle}
              >
                <option value="CUSTOMER">Customer</option>
                <option value="PROVIDER">Service Provider</option>
              </select>
            </label>

            <button type="submit" disabled={loading} style={primaryBtnStyle}>
              {loading ? 'Sending OTP...' : 'Send OTP'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerifyOtp} style={{ display: 'grid', gap: '1rem' }}>
            {devOtp && (
              <div
                style={{
                  background: '#eff6ff',
                  border: '1px solid #bfdbfe',
                  color: '#1e40af',
                  padding: '0.65rem 0.85rem',
                  borderRadius: '8px',
                  fontSize: '0.88rem',
                }}
              >
                Dev OTP: <strong>{devOtp}</strong>
              </div>
            )}

            <label style={labelStyle}>
              6-Digit OTP for {phone}
              <input
                type="text"
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                maxLength={6}
                required
                style={inputStyle}
              />
            </label>

            <button type="submit" disabled={loading} style={primaryBtnStyle}>
              {loading ? 'Verifying...' : 'Verify & Continue'}
            </button>

            <button
              type="button"
              onClick={() => setStep('request')}
              style={secondaryBtnStyle}
            >
              Change phone number
            </button>
          </form>
        )}
      </div>
    </main>
  );
}

const cardStyle: React.CSSProperties = {
  background: '#ffffff',
  border: '1px solid #e2e8f0',
  borderRadius: '12px',
  padding: '1.75rem',
};

const labelStyle: React.CSSProperties = {
  display: 'grid',
  gap: '0.35rem',
  fontSize: '0.88rem',
  fontWeight: 600,
  color: '#1e293b',
};

const inputStyle: React.CSSProperties = {
  padding: '0.6rem 0.75rem',
  border: '1px solid #cbd5e1',
  borderRadius: '8px',
  fontSize: '0.95rem',
};

const primaryBtnStyle: React.CSSProperties = {
  background: '#2563eb',
  color: '#ffffff',
  border: 'none',
  borderRadius: '8px',
  padding: '0.65rem 1rem',
  fontSize: '0.95rem',
  fontWeight: 600,
  cursor: 'pointer',
};

const secondaryBtnStyle: React.CSSProperties = {
  background: '#f1f5f9',
  color: '#334155',
  border: '1px solid #cbd5e1',
  borderRadius: '8px',
  padding: '0.55rem 1rem',
  fontSize: '0.88rem',
  cursor: 'pointer',
};

const errorStyle: React.CSSProperties = {
  background: '#fef2f2',
  border: '1px solid #fecaca',
  color: '#b91c1c',
  padding: '0.65rem 0.85rem',
  borderRadius: '8px',
  fontSize: '0.85rem',
  marginBottom: '1rem',
};
