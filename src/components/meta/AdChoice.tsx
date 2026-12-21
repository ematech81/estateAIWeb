'use client';

import { useEffect, useState } from 'react';
import { getAdConsent, pixelId, setAdConsent, type AdConsent } from '@/lib/metaPixel';

/** Lets a visitor change their advertising choice (shown on the privacy page). */
export function AdChoice() {
  const [choice, setChoice] = useState<AdConsent | null>(null);

  useEffect(() => setChoice(getAdConsent()), []);

  if (!pixelId) return null;

  function change(value: AdConsent) {
    setAdConsent(value);
    // Reloading removes a Pixel that is already running.
    window.location.reload();
  }

  return (
    <div className="mt-stack-lg rounded-xl border border-border-gray-200 p-4">
      <p className="body-md text-on-surface">
        Advertising cookies (Meta Pixel): <strong>{choice === 'yes' ? 'accepted' : 'not accepted'}</strong>
      </p>
      <button type="button" onClick={() => change(choice === 'yes' ? 'no' : 'yes')} className="btn-tertiary mt-3">
        {choice === 'yes' ? 'Turn off' : 'Accept'}
      </button>
    </div>
  );
}
