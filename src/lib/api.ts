import { getToken } from './auth';
import type {
  CreateListingInput,
  ListingDraft,
  Property,
  PropertyType,
  PublicProperty,
  UnavailableReason,
} from '@/types/property';
import { getVisitorId } from './visitor';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api';

export class ApiClientError extends Error {
  constructor(
    message: string,
    public status: number,
    // A short machine-readable reason some errors carry, e.g. LISTING_LIMIT_REACHED.
    public code?: string,
  ) {
    super(message);
  }
}

// AuthContext registers this so an expired login signs the visitor out, rather
// than leaving the site looking signed in while every request fails.
let onUnauthorized: (() => void) | null = null;
export function setUnauthorizedHandler(handler: (() => void) | null): void {
  onUnauthorized = handler;
}

export interface SavedSearchFilters {
  q?: string;
  state?: string;
  city?: string;
  propertyType?: PropertyType;
  minPrice?: number;
  maxPrice?: number;
}

export interface SavedSearch {
  _id: string;
  filters: SavedSearchFilters;
  alerts: boolean;
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });

  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    // Not for a mistyped current password on the change-password form.
    if (res.status === 401 && token && token === getToken() && path !== '/users/me/password') onUnauthorized?.();
    throw new ApiClientError(body.message ?? 'Request failed', res.status, body.details?.code);
  }
  return body as T;
}

// Matches the backend's toPublicUser() exactly (api/src/models/User.ts) —
// used for both auth responses and the profile page's GET /users/me.
export interface UserProfile {
  id: string;
  email: string;
  name: string;
  role: string;
  phone?: string;
  businessName?: string;
  primaryLocation?: string;
  verificationStatus: 'unverified' | 'pending' | 'verified';
  // Confirms the agent owns the email they registered with — separate
  // from verificationStatus above (agent-identity/KYC-style, still
  // foundation-only). This one has a real flow: see /verify-email.
  emailVerified: boolean;
  // The *effective* tier — the backend already lazily reverts an expired
  // paid plan to 'free' for display, so this never shows a stale "Premium"
  // for a lapsed pass.
  planTier: 'free' | 'basic' | 'premium';
  planExpiresAt?: string;
  // Recipient-side opt-in for the "new listing" email — see Settings.
  emailMarketingOptIn: boolean;
  createdAt: string;
}

export interface AuthResponse {
  token: string;
  user: UserProfile;
}

// Public agent-directory shape — deliberately no email/phone (matches the
// backend's toPublicAgent(); contact details are only revealed by a listing's "Contact the Agent" flow,
// not a public directory).
export interface PublicAgent {
  id: string;
  name: string;
  role: string;
  businessName?: string;
  primaryLocation?: string;
  verificationStatus: 'unverified' | 'pending' | 'verified';
  createdAt: string;
  activeListingCount: number;
}

export interface ListingPerformance {
  id: string;
  title: string;
  city: string;
  status: string;
  unavailableReason?: 'sold' | 'rented' | 'withdrawn' | 'removed';
  views: number;
  uniqueVisitors: number;
  contactClicks: number;
  contactReveals: number;
}

// How many listings the signed-in user may still create this month.
export interface ListingQuota {
  tier: 'free' | 'basic' | 'premium';
  planName: string;
  limit: number | null; // null = unlimited
  used: number;
  remaining: number | null;
  canList: boolean;
  resetsAt: string;
}

export interface PerformanceReport {
  days: number;
  totals: { views: number; uniqueVisitors: number; contactClicks: number; contactReveals: number };
  daily: { date: string; views: number }[];
  listings: ListingPerformance[];
  // True on the Free plan: last 7 days and totals only, no per-listing breakdown.
  limited?: boolean;
}

// Which step of the search found these results. Anything but "exact" means the
// listings are close matches, not everything the visitor typed.
export type MatchTier = 'exact' | 'location_bedrooms' | 'location' | 'attributes' | 'text' | 'none';

export interface SearchListingsResponse {
  listings: PublicProperty[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  matchTier?: MatchTier;
  // What the typed text was read as; only present when text was searched.
  parsed?: {
    location?: string;
    bedrooms?: number;
    propertyType?: string;
    selfContained?: boolean;
    minPrice?: number;
    maxPrice?: number;
  };
}

export const api = {
  register: (input: {
    email: string;
    password: string;
    name: string;
    role: 'agent' | 'agency' | 'owner';
    phone?: string;
    businessName?: string;
    primaryLocation?: string;
  }) => request<AuthResponse>('/auth/register', { method: 'POST', body: JSON.stringify(input) }),

  login: (input: { email: string; password: string; rememberMe?: boolean }) =>
    request<AuthResponse>('/auth/login', { method: 'POST', body: JSON.stringify(input) }),

  // Always resolves with the same generic message, whether or not the
  // email is actually registered — the backend deliberately doesn't
  // distinguish, so this never gives the UI anything to leak either.
  forgotPassword: (email: string) =>
    request<{ message: string }>('/auth/forgot-password', { method: 'POST', body: JSON.stringify({ email }) }),

  resetPassword: (token: string, newPassword: string) =>
    request<{ message: string }>('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ token, newPassword }),
    }),

  // The code the agent received by email — needs the agent's login token,
  // which request() attaches.
  verifyEmail: (code: string) =>
    request<{ message: string }>('/auth/verify-email', { method: 'POST', body: JSON.stringify({ code }) }),

  resendVerification: () =>
    request<{ message: string; alreadyVerified: boolean }>('/auth/resend-verification', { method: 'POST' }),

  generateListingDraft: (text: string) =>
    request<{ draft: ListingDraft }>('/listings/draft', { method: 'POST', body: JSON.stringify({ text }) }),

  createListing: (input: CreateListingInput) =>
    request<{ listing: Property }>('/listings', { method: 'POST', body: JSON.stringify(input) }),

  dismissApprovalNotice: (id: string) => request<void>(`/listings/${id}/dismiss-approval`, { method: 'POST' }),

  getMyListings: () => request<{ listings: Property[] }>('/listings/mine'),
  getListingQuota: () => request<ListingQuota>('/listings/quota'),

  deleteListing: (id: string) => request<void>(`/listings/${id}`, { method: 'DELETE' }),

  updateListing: (id: string, input: Partial<CreateListingInput>) =>
    request<{ listing: Property }>(`/listings/${id}`, { method: 'PATCH', body: JSON.stringify(input) }),

  // Take a listing off the market (hidden from the public, kept in the
  // agent's dashboard) or put it back.
  setListingAvailability: (id: string, input: { available: true } | { available: false; reason: Exclude<UnavailableReason, 'removed'> }) =>
    request<{ listing: Property }>(`/listings/${id}/availability`, { method: 'PATCH', body: JSON.stringify(input) }),

  // Public — basic text/city matching, not AI-ranked (see listing.service.ts).
  searchListings: (
    params: {
      q?: string;
      state?: string;
      city?: string;
      limit?: number;
      page?: number;
      international?: boolean;
      propertyType?: PropertyType;
      minPrice?: number;
      maxPrice?: number;
      agentId?: string;
      featured?: boolean;
    } = {},
  ) => {
    const query = new URLSearchParams();
    if (params.q) query.set('q', params.q);
    if (params.featured) query.set('featured', 'true');
    if (params.state) query.set('state', params.state);
    if (params.city) query.set('city', params.city);
    if (params.limit) query.set('limit', String(params.limit));
    if (params.page) query.set('page', String(params.page));
    if (params.international != null) query.set('international', String(params.international));
    if (params.propertyType) query.set('propertyType', params.propertyType);
    if (params.minPrice != null) query.set('minPrice', String(params.minPrice));
    if (params.maxPrice != null) query.set('maxPrice', String(params.maxPrice));
    if (params.agentId) query.set('agentId', params.agentId);
    const qs = query.toString();
    return request<SearchListingsResponse>(
      `/listings${qs ? `?${qs}` : ''}`,
    );
  },

  reportListing: (id: string, input: { reason: string; details?: string }) =>
    request<{ ok: boolean }>(`/listings/${id}/report`, { method: 'POST', body: JSON.stringify(input) }),

  getSavedSearches: () => request<{ searches: SavedSearch[] }>('/saved-searches'),
  saveSearch: (input: { filters: SavedSearchFilters; alerts: boolean }) =>
    request<{ search: SavedSearch }>('/saved-searches', { method: 'POST', body: JSON.stringify(input) }),
  setSavedSearchAlerts: (id: string, alerts: boolean) =>
    request<{ search: SavedSearch }>(`/saved-searches/${id}`, { method: 'PATCH', body: JSON.stringify({ alerts }) }),
  deleteSavedSearch: (id: string) => request<void>(`/saved-searches/${id}`, { method: 'DELETE' }),

  // Public — approved (active) listings only.
  getListing: (id: string) => request<{ listing: PublicProperty }>(`/listings/${id}`),

  // Public — fetched only after the seeker accepts the platform disclaimer,
  // so agent email/phone aren't part of the regular listing payload.
  // A POST because revealing the details is itself a tracked action.
  getListingContact: (id: string) =>
    request<{ contact: { name: string; email: string; phone?: string; businessName?: string } }>(
      `/listings/${id}/contact`,
      { method: 'POST', body: JSON.stringify({ visitorId: getVisitorId() }) },
    ),

  getMe: () => request<{ user: UserProfile }>('/users/me'),

  updateProfile: (input: {
    name?: string;
    phone?: string;
    businessName?: string;
    primaryLocation?: string;
    emailMarketingOptIn?: boolean;
  }) => request<{ user: UserProfile }>('/users/me', { method: 'PATCH', body: JSON.stringify(input) }),

  changePassword: (input: { currentPassword: string; newPassword: string }) =>
    request<{ message: string; token?: string }>('/users/me/password', { method: 'PATCH', body: JSON.stringify(input) }),

  // 204 No Content — nothing to parse, but request() always calls
  // res.json() first; that .catch(() => ({})) fallback in request() makes
  // an empty body safe to await here too.
  deleteAccount: (password: string) =>
    request<Record<string, never>>('/users/me', { method: 'DELETE', body: JSON.stringify({ password }) }),

  // Real numbers we already store — no view/click tracking exists, so none
  // are reported (see api/src/modules/analytics/analytics.service.ts).
  initiateCheckout: (plan: 'basic' | 'premium') =>
    request<{ checkoutUrl: string }>('/payments/checkout', { method: 'POST', body: JSON.stringify({ plan }) }),

  getPaymentStatus: (reference: string) =>
    request<{ status: 'pending' | 'success' | 'failed'; plan: 'basic' | 'premium' }>(
      `/payments/${encodeURIComponent(reference)}`,
    ),

  cancelPlan: () => request<{ user: UserProfile }>('/payments/cancel', { method: 'POST' }),

  getMyAnalytics: () =>
    request<{
      listingsByStatus: Record<string, number>;
      listingsByMonth: { month: string; count: number }[];
      limited?: boolean;
    }>('/analytics/mine'),

  // Public, fire-and-forget — records a view / "Contact the Agent" click for
  // the listing's performance stats. Never throws: tracking must not break
  // the page. `keepalive` lets it finish even if the visitor navigates away.
  trackEvent: async (propertyId: string, type: 'view' | 'contact_click'): Promise<void> => {
    try {
      await request('/events', {
        method: 'POST',
        keepalive: true,
        body: JSON.stringify({ propertyId, type, visitorId: getVisitorId() }),
      });
    } catch {
      // ignore
    }
  },

  getMyPerformance: (days: 7 | 30 | 90 = 30) => request<PerformanceReport>(`/analytics/performance?days=${days}`),

  getUploadSignature: () =>
    request<{ timestamp: number; signature: string; apiKey: string; cloudName: string; folder: string; allowedFormats?: string }>(
      '/uploads/signature',
      { method: 'POST' },
    ),

  // Public — the Header's "Agents" directory.
  getAgents: (params: { page?: number; limit?: number } = {}) => {
    const query = new URLSearchParams();
    if (params.page) query.set('page', String(params.page));
    if (params.limit) query.set('limit', String(params.limit));
    const qs = query.toString();
    return request<{ agents: PublicAgent[]; total: number; page: number; limit: number; totalPages: number }>(
      `/users/agents${qs ? `?${qs}` : ''}`,
    );
  },

  getAgent: (id: string) => request<{ agent: PublicAgent }>(`/users/agents/${id}`),
};
