'use client';

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api, type ListingQuota } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';

// Every "List property" / "Add a listing" button goes through here. If the
// agent has used up this month's allowance on their plan, a pop-up explains
// it and offers an upgrade instead of opening an empty form. The server still
// enforces the limit on submit; this only saves people the wasted effort.
interface ListingGate {
  // Open the new-listing page, or the upgrade pop-up when the plan is full.
  startListing: () => Promise<void>;
  // Show the pop-up now (the server said no while submitting).
  showLimit: () => Promise<void>;
  openLimit: (quota: ListingQuota) => void;
}

const ListingGateContext = createContext<ListingGate | null>(null);

export function useListingGate(): ListingGate {
  const gate = useContext(ListingGateContext);
  if (!gate) throw new Error('useListingGate must be used inside <ListingGateProvider>');
  return gate;
}

export function ListingGateProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { isAuthenticated } = useAuth();
  const [quota, setQuota] = useState<ListingQuota | null>(null);

  const openLimit = useCallback((q: ListingQuota) => setQuota(q), []);

  const startListing = useCallback(async () => {
    if (!isAuthenticated) {
      router.push('/register');
      return;
    }
    try {
      const q = await api.getListingQuota();
      if (!q.canList) {
        setQuota(q);
        return;
      }
    } catch {
      // Could not check (offline, say): let them through. The server decides on submit.
    }
    router.push('/agent/listings/new');
  }, [isAuthenticated, router]);

  const showLimit = useCallback(async () => {
    try {
      setQuota(await api.getListingQuota());
    } catch {
      // The form already shows the server's message.
    }
  }, []);

  const value = useMemo(() => ({ startListing, showLimit, openLimit }), [startListing, showLimit, openLimit]);

  return (
    <ListingGateContext.Provider value={value}>
      {children}
      {quota && <LimitDialog quota={quota} onClose={() => setQuota(null)} />}
    </ListingGateContext.Provider>
  );
}

function LimitDialog({ quota, onClose }: { quota: ListingQuota; onClose: () => void }) {
  const limit = quota.limit ?? 0;
  const resets = new Date(quota.resetsAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
  const next =
    quota.tier === 'free'
      ? 'Basic (NGN 5,000) gives you 5 listings a month, and Premium (NGN 15,000) gives you unlimited listings.'
      : 'Premium (NGN 15,000) gives you unlimited listings.';

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 px-margin-mobile"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="listing-limit-title"
        className="w-full max-w-md rounded-xl bg-surface-container-lowest p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-tertiary-container/20">
          <span className="material-symbols-outlined text-tertiary-container">workspace_premium</span>
        </div>
        <h2 id="listing-limit-title" className="headline-md font-bold text-on-surface">
          You&apos;ve used all your listings this month
        </h2>
        <p className="body-md mt-2 text-on-surface-variant">
          Your {quota.planName} plan allows {limit} listing{limit === 1 ? '' : 's'} a month, and you&apos;ve
          listed {quota.used}. Upgrade to add more properties now. {next}
        </p>
        <p className="label-md mt-2 text-on-surface-variant">Your allowance also resets on {resets}.</p>
        <div className="mt-5 flex flex-col gap-2 sm:flex-row-reverse">
          <Link
            href="/agent/upgrade"
            onClick={onClose}
            className="btn-primary w-full text-center sm:w-auto"
          >
            Upgrade plan
          </Link>
          <button
            type="button"
            onClick={onClose}
            className="label-md w-full rounded-lg border border-border-gray-200 px-6 py-3 font-medium text-on-surface transition-colors hover:bg-surface-container-high sm:w-auto"
          >
            Not now
          </button>
        </div>
      </div>
    </div>
  );
}
