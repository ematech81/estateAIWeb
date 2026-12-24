'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { useListingGate } from '@/context/ListingGateContext';

// A "list a property" button for signed-in agents. It still has a real href
// (so "open in new tab" works), but a normal click first checks the plan's
// monthly allowance and shows the upgrade pop-up when it is used up.
export function ListPropertyLink({ className, children }: { className?: string; children: ReactNode }) {
  const { startListing } = useListingGate();
  return (
    <Link
      href="/agent/listings/new"
      className={className}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
        e.preventDefault();
        void startListing();
      }}
    >
      {children}
    </Link>
  );
}
