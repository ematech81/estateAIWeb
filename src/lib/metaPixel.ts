// The Meta (Facebook) Pixel. Nothing is loaded or sent unless
// NEXT_PUBLIC_META_PIXEL_ID is set AND the visitor has accepted, and never
// on pages whose address can carry a secret.
const CONSENT_KEY = 'estateai_ad_consent';
const PRIVATE_PATHS = ['/reset-password', '/verify-email'];

export type AdConsent = 'yes' | 'no';

export const pixelId = /^\d+$/.test(process.env.NEXT_PUBLIC_META_PIXEL_ID ?? '')
  ? process.env.NEXT_PUBLIC_META_PIXEL_ID!
  : null;

export const isPrivatePath = (path: string) => PRIVATE_PATHS.some((p) => path.startsWith(p));

export function getAdConsent(): AdConsent | null {
  try {
    const value = window.localStorage.getItem(CONSENT_KEY);
    return value === 'yes' || value === 'no' ? value : null;
  } catch {
    return null;
  }
}

export function setAdConsent(value: AdConsent): void {
  try {
    window.localStorage.setItem(CONSENT_KEY, value);
  } catch {
    // Storage blocked: the choice just isn't remembered.
  }
}

function loadPixel(id: string) {
  const w = window as any;
  if (w.fbq) return w.fbq;

  // Meta's standard loader: calls are queued until their script arrives.
  const fbq: any = function (...args: unknown[]) {
    if (fbq.callMethod) fbq.callMethod(...args);
    else fbq.queue.push(args);
  };
  w.fbq = w._fbq = fbq;
  fbq.push = fbq;
  fbq.loaded = true;
  fbq.version = '2.0';
  fbq.queue = [];
  // Page views are sent by us, so private pages can be skipped. autoConfig
  // off stops Meta collecting clicks and page details by itself.
  fbq.disablePushState = true;
  fbq('set', 'autoConfig', false, id);
  fbq('init', id);

  const script = document.createElement('script');
  script.async = true;
  script.src = 'https://connect.facebook.net/en_US/fbevents.js';
  document.head.appendChild(script);
  return fbq;
}

export function trackEvent(name: string, params?: Record<string, unknown>, eventID?: string) {
  if (typeof window === 'undefined' || !pixelId) return;
  if (getAdConsent() !== 'yes' || isPrivatePath(window.location.pathname)) return;
  try {
    loadPixel(pixelId)('track', name, params ?? {}, eventID ? { eventID } : undefined);
  } catch {
    // Tracking must never break the page.
  }
}
