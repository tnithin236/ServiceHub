export const API_URL =
  process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api';

export interface AuthUser {
  id: string;
  phone: string;
  email: string | null;
  name: string | null;
  role: 'CUSTOMER' | 'PROVIDER' | 'ADMIN' | 'SUPPORT';
}

export interface ServiceItem {
  id: string;
  categoryId: string;
  name: string;
  description: string | null;
  basePricePaise: number;
  unit: string;
}

export interface CategoryItem {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  services: ServiceItem[];
}

export interface ProviderSearchResult {
  providerId: string;
  businessName: string;
  bio: string | null;
  city: string;
  ratingAvg: number;
  ratingCount: number;
  serviceRadiusKm: number;
  distanceMeters: number;
  minPricePaise: number;
  serviceCount: number;
  isFeatured?: boolean;
}

export interface AddressItem {
  id: string;
  label: string;
  line1: string;
  city: string;
  pincode: string;
  latitude: number;
  longitude: number;
}

export interface BookingItem {
  id: string;
  status: string;
  scheduledAt: string;
  baseAmountPaise: number;
  commissionPaise: number;
  providerEarningPaise: number;
  totalAmountPaise: number;
  notes: string | null;
  service?: { id: string; name: string };
  provider?: { id: string; businessName: string };
  address?: AddressItem;
}

export function formatInr(paise: number): string {
  return `₹${(paise / 100).toLocaleString('en-IN')}`;
}

export function getStoredAuth(): {
  accessToken: string | null;
  refreshToken: string | null;
  user: AuthUser | null;
} {
  if (typeof window === 'undefined') {
    return { accessToken: null, refreshToken: null, user: null };
  }
  const accessToken = localStorage.getItem('sh_access_token');
  const refreshToken = localStorage.getItem('sh_refresh_token');
  const rawUser = localStorage.getItem('sh_user');
  return {
    accessToken,
    refreshToken,
    user: rawUser ? (JSON.parse(rawUser) as AuthUser) : null,
  };
}

export function saveAuth(
  accessToken: string,
  refreshToken: string,
  user: AuthUser,
) {
  localStorage.setItem('sh_access_token', accessToken);
  localStorage.setItem('sh_refresh_token', refreshToken);
  localStorage.setItem('sh_user', JSON.stringify(user));
  window.dispatchEvent(new Event('sh-auth-change'));
}

export function clearAuth() {
  localStorage.removeItem('sh_access_token');
  localStorage.removeItem('sh_refresh_token');
  localStorage.removeItem('sh_user');
  window.dispatchEvent(new Event('sh-auth-change'));
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const { accessToken } = getStoredAuth();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };

  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  }

  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ message: res.statusText }));
    const msg = Array.isArray(err.message)
      ? err.message.join(', ')
      : err.message ?? 'Request failed';
    throw new Error(msg);
  }

  return res.json() as Promise<T>;
}
