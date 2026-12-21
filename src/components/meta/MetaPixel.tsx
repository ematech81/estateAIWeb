'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { getAdConsent, isPrivatePath, pixelId, setAdConsent, trackEvent, type AdConsent } from '@/lib/metaPixel';

/** Records page views and asks visitors once whether they allow it. */
export default function MetaPixel() {
  const pathname = usePathname();
  const [askConsent, setAskConsent] = useState(false);

  useEffect(() => {
    setAskConsent(Boolean(pixelId) && getAdConsent() === null);
    trackEvent('PageView');
  }, [pathname]);

  function choose(value: AdConsent) {
    setAdConsent(value);
    setAskConsent(false);
    trackEvent('PageView');
  }

  if (!askConsent || isPrivatePath(pathname)) return null;

  return (
    <div
      role="dialog"
      aria-label="Advertising cookies"
      className="fixed inset-x-4 bottom-20 z-[60] mx-auto flex max-w-2xl flex-col gap-3 rounded-xl border border-border-gray-200 bg-surface-container-lowest p-4 shadow-lg sm:flex-row sm:items-center md:bottom-4"
    >
      <p className="body-md flex-1 text-on-surface">
        We use the Meta Pixel to measure and improve our ads on Facebook and Instagram. It only runs if you accept.{' '}
        <Link href="/privacy" className="font-semibold text-secondary underline">
          Privacy Policy
        </Link>
      </p>
      <div className="flex gap-2">
        <button type="button" onClick={() => choose('no')} className="btn-tertiary">
          Decline
        </button>
        <button type="button" onClick={() => choose('yes')} className="btn-primary">
          Accept
        </button>
      </div>
    </div>
  );
}
