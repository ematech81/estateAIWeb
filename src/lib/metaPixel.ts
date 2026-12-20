export function trackEvent(
  name: string,
  params?: Record<string, unknown>
) {
  if (typeof window === 'undefined') return;
  const fbq = (window as any).fbq;
  if (typeof fbq !== 'function') return;
  try {
    fbq('track', name, params ?? {});
  } catch {}
}