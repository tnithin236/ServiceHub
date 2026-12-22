'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { apiFetch, formatInr, getStoredAuth } from '@/lib/api';

interface BookingDraft {
  providerId: string;
  providerName: string;
  serviceId: string;
  serviceName: string;
  pricePaise: number;
  addressId: string | null;
  addressLabel: string | null;
  scheduledAt: string;
}

interface ChatResponse {
  conversationId: string;
  status: string;
  escalated: boolean;
  reply: string;
  bookingDraft: BookingDraft | null;
}

interface MessageBubble {
  role: 'USER' | 'ASSISTANT';
  content: string;
  draft?: BookingDraft | null;
}

export default function AssistantPage() {
  const router = useRouter();
  const [conversationId, setConversationId] = useState<string | undefined>();
  const [input, setInput] = useState('I need an electrician for a fan repair tomorrow');
  const [messages, setMessages] = useState<MessageBubble[]>([
    {
      role: 'ASSISTANT',
      content:
        'Hi! Tell me what home service you need (e.g. "I need an electrician for a fan repair tomorrow") and I will check real verified providers near you.',
    },
  ]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSignedIn, setIsSignedIn] = useState(true);

  useEffect(() => {
    const { user } = getStoredAuth();
    if (!user) setIsSignedIn(false);
  }, []);

  async function sendMessage(e: React.FormEvent) {
    e.preventDefault();
    if (!input.trim()) return;
    setError(null);
    const userText = input.trim();
    setInput('');
    setMessages((prev) => [...prev, { role: 'USER', content: userText }]);
    setLoading(true);

    try {
      const res = await apiFetch<ChatResponse>('/assistant/chat', {
        method: 'POST',
        body: JSON.stringify({
          conversationId,
          message: userText,
          latitude: 12.9716,
          longitude: 77.5946,
        }),
      });
      setConversationId(res.conversationId);
      setMessages((prev) => [
        ...prev,
        {
          role: 'ASSISTANT',
          content: res.reply,
          draft: res.bookingDraft,
        },
      ]);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  async function confirmDraft(draft: BookingDraft) {
    if (!conversationId || !draft.addressId) {
      setError('Please save a customer address first on the Marketplace page.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await apiFetch('/assistant/confirm', {
        method: 'POST',
        body: JSON.stringify({
          conversationId,
          providerId: draft.providerId,
          serviceId: draft.serviceId,
          addressId: draft.addressId,
          scheduledAt: draft.scheduledAt,
        }),
      });
      router.push('/bookings');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  if (!isSignedIn) {
    return (
      <main style={{ maxWidth: 760, margin: '3rem auto', padding: '0 1.5rem' }}>
        <p style={{ marginBottom: '1rem' }}>Sign in as a Customer to use the AI Service Assistant.</p>
        <Link href="/login" style={{ color: '#2563eb', fontWeight: 600 }}>
          Go to OTP Login →
        </Link>
      </main>
    );
  }

  return (
    <main style={{ maxWidth: 760, margin: '0 auto', padding: '2.5rem 1.5rem' }}>
      <h1 style={{ fontSize: '1.75rem', fontWeight: 700, marginBottom: '0.35rem' }}>
        AI Service Assistant
      </h1>
      <p style={{ color: '#475569', marginBottom: '1.5rem', fontSize: '0.92rem' }}>
        Tool-restricted assistant: searches real PostGIS providers, checks pricing &amp; availability,
        requires explicit confirmation, and escalates complaints to human support.
      </p>

      {error && (
        <div
          style={{
            background: '#fef2f2',
            border: '1px solid #fecaca',
            color: '#b91c1c',
            padding: '0.75rem 1rem',
            borderRadius: '8px',
            marginBottom: '1rem',
            fontSize: '0.88rem',
          }}
        >
          {error}
        </div>
      )}

      <div
        style={{
          background: '#ffffff',
          border: '1px solid #e2e8f0',
          borderRadius: '12px',
          padding: '1.25rem',
          minHeight: 360,
          display: 'flex',
          flexDirection: 'column',
          gap: '0.85rem',
          marginBottom: '1rem',
        }}
      >
        {messages.map((m, idx) => (
          <div
            key={idx}
            style={{
              alignSelf: m.role === 'USER' ? 'flex-end' : 'flex-start',
              maxWidth: '82%',
              background: m.role === 'USER' ? '#2563eb' : '#f1f5f9',
              color: m.role === 'USER' ? '#ffffff' : '#0f172a',
              padding: '0.75rem 1rem',
              borderRadius: '10px',
              whiteSpace: 'pre-line',
              fontSize: '0.92rem',
            }}
          >
            {m.content}
            {m.draft && (
              <div
                style={{
                  marginTop: '0.75rem',
                  padding: '0.75rem',
                  background: '#ffffff',
                  color: '#0f172a',
                  border: '1px solid #cbd5e1',
                  borderRadius: '8px',
                }}
              >
                <div style={{ fontWeight: 700, marginBottom: '0.25rem' }}>
                  Draft: {m.draft.serviceName}
                </div>
                <div style={{ fontSize: '0.84rem', color: '#475569', marginBottom: '0.6rem' }}>
                  Provider: {m.draft.providerName} • Price: {formatInr(m.draft.pricePaise)}
                </div>
                <button
                  onClick={() => confirmDraft(m.draft!)}
                  disabled={loading}
                  style={{
                    background: '#16a34a',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: '6px',
                    padding: '0.45rem 0.85rem',
                    fontWeight: 600,
                    fontSize: '0.84rem',
                    cursor: 'pointer',
                  }}
                >
                  Confirm &amp; Create Booking
                </button>
              </div>
            )}
          </div>
        ))}
      </div>

      <form onSubmit={sendMessage} style={{ display: 'flex', gap: '0.75rem' }}>
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask for an electrician, plumber, cleaner..."
          style={{
            flex: 1,
            padding: '0.65rem 0.9rem',
            border: '1px solid #cbd5e1',
            borderRadius: '8px',
            fontSize: '0.95rem',
          }}
        />
        <button
          type="submit"
          disabled={loading}
          style={{
            background: '#2563eb',
            color: '#ffffff',
            border: 'none',
            borderRadius: '8px',
            padding: '0.65rem 1.25rem',
            fontWeight: 600,
            cursor: 'pointer',
          }}
        >
          {loading ? 'Thinking...' : 'Send'}
        </button>
      </form>
    </main>
  );
}
