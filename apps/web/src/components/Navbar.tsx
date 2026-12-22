'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { AuthUser, clearAuth, getStoredAuth } from '@/lib/api';

export function Navbar() {
  const [user, setUser] = useState<AuthUser | null>(null);

  useEffect(() => {
    const sync = () => setUser(getStoredAuth().user);
    sync();
    window.addEventListener('sh-auth-change', sync);
    return () => window.removeEventListener('sh-auth-change', sync);
  }, []);

  return (
    <nav
      style={{
        background: '#ffffff',
        borderBottom: '1px solid #e2e8f0',
        padding: '0.85rem 1.5rem',
      }}
    >
      <div
        style={{
          maxWidth: 1040,
          margin: '0 auto',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '1rem',
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem' }}>
          <Link
            href="/"
            style={{
              fontWeight: 700,
              fontSize: '1.15rem',
              color: '#0f172a',
              textDecoration: 'none',
            }}
          >
            ServiceHub
          </Link>
          <Link href="/" style={navLinkStyle}>
            Marketplace
          </Link>
          <Link href="/assistant" style={navLinkStyle}>
            AI Assistant
          </Link>
          <Link href="/bookings" style={navLinkStyle}>
            My Bookings
          </Link>
          <Link href="/provider" style={navLinkStyle}>
            Provider Portal
          </Link>
          <Link href="/admin" style={navLinkStyle}>
            Admin
          </Link>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          {user ? (
            <>
              <span style={{ fontSize: '0.85rem', color: '#475569' }}>
                {user.name ?? user.phone} ({user.role})
              </span>
              <button
                onClick={clearAuth}
                style={{
                  background: '#f1f5f9',
                  border: '1px solid #cbd5e1',
                  borderRadius: '6px',
                  padding: '0.35rem 0.75rem',
                  fontSize: '0.82rem',
                  cursor: 'pointer',
                }}
              >
                Sign out
              </button>
            </>
          ) : (
            <Link
              href="/login"
              style={{
                background: '#2563eb',
                color: '#ffffff',
                borderRadius: '6px',
                padding: '0.4rem 0.9rem',
                fontSize: '0.85rem',
                fontWeight: 600,
                textDecoration: 'none',
              }}
            >
              Sign in with OTP
            </Link>
          )}
        </div>
      </div>
    </nav>
  );
}

const navLinkStyle: React.CSSProperties = {
  fontSize: '0.9rem',
  color: '#475569',
  textDecoration: 'none',
  fontWeight: 500,
};
