'use client';

import { formatMoney } from '@/lib/money';
import { headlinePrice } from '@/lib/listingForm';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, ApiClientError } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { profileCompletionPercent } from '@/lib/profileCompletion';
import { AgentLayout } from '@/components/layout/AgentLayout';
import { PageLoader } from '@/components/ui/PageLoader';
import { MetricCard } from '@/components/ui/MetricCard';
import { EmailVerificationBanner } from '@/components/agent/EmailVerificationBanner';
import { ListingAvailabilityButton } from '@/components/agent/ListingAvailabilityButton';
import type { Property } from '@/types/property';

export default function AgentDashboardPage() {
  const router = useRouter();
  const { isAuthenticated, isLoading, user } = useAuth();
  const [listings, setListings] = useState<Property[] | null>(null);
  const [viewCount, setViewCount] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isLoading) return;
    if (!isAuthenticated) {
      router.push('/login');
      return;
    }
    api
      .getMyListings()
      .then((res) => setListings(res.listings))
      .catch(() => setError('Could not load your listings. Please try logging in again.'));
    // Performance failing shouldn't block the rest of the dashboard from
    // rendering — the metric just stays blank rather than erroring the page.
    api
      .getMyPerformance(30)
      .then((res) => setViewCount(res.totals.views))
      .catch(() => {});
  }, [isLoading, isAuthenticated, router]);

  const activeCount = listings?.filter((l) => l.status === 'active').length ?? null;
  const completion = user ? profileCompletionPercent(user) : null;
  const approved = listings?.filter((l) => l.status === 'active' && l.approvalNoticePending) ?? [];

  function dismissApproval(id: string) {
    setListings((prev) => prev?.map((l) => (l._id === id ? { ...l, approvalNoticePending: false } : l)) ?? prev);
    // If this fails the message simply shows again next visit.
    api.dismissApprovalNotice(id).catch(() => {});
  }

  return (
    <AgentLayout>
      <div className="mx-auto max-w-container-max space-y-stack-lg px-margin-mobile py-stack-lg md:px-gutter">
        {user && !user.emailVerified && <EmailVerificationBanner />}

        {approved.map((listing) => (
          <div
            key={listing._id}
            role="status"
            className="flex items-start gap-3 rounded-xl border border-secondary bg-secondary/10 p-4"
          >
            <span className="material-symbols-outlined text-secondary">celebration</span>
            <p className="body-md flex-1 text-on-surface">
              <span className="font-bold">Congratulations!</span> Your listing “{listing.title}” has been approved and
              is now live.{' '}
              <Link href={`/properties/${listing._id}`} className="font-semibold text-secondary underline">
                View listing
              </Link>
            </p>
            <button type="button" aria-label="Close" onClick={() => dismissApproval(listing._id)} className="flex">
              <span className="material-symbols-outlined text-on-surface-variant">close</span>
            </button>
          </div>
        ))}

        <div className="flex flex-col items-start justify-between gap-4 md:flex-row md:items-end">
          <div>
            <h2 className="headline-lg-mobile md:headline-lg font-bold text-primary">
              Welcome back{user ? `, ${user.name.split(' ')[0]}` : ''}
            </h2>
            <p className="body-md mt-1 text-on-surface-variant">
              Here is the overview of your real estate portfolio.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/"
              className="flex items-center gap-2 rounded-lg border-2 border-secondary bg-secondary/10 px-4 py-2 text-label-md font-bold text-secondary transition-colors hover:bg-secondary/20"
            >
              <span className="material-symbols-outlined text-[18px]">home</span>
              Go to home
            </Link>
            <Link
              href="/agent/listings/new"
              className="flex items-center gap-2 rounded-lg bg-trust-blue-900 px-4 py-2 text-label-md text-white transition-opacity hover:opacity-90 md:hidden"
            >
              <span className="material-symbols-outlined text-[18px]">add</span>
              New Listing
            </Link>
          </div>
        </div>

        {/* Metrics — real numbers only. The reference design's trend badges
            ("+12%") and view/like counts aren't backed by anything we track
            (no historical snapshots), so they're left out rather than shown as
            fake data. Views are real, counted visitor activity. */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3 md:gap-gutter">
          <MetricCard icon="real_estate_agent" label="Active Listings" value={activeCount} />
          <MetricCard icon="visibility" label="Views (30 days)" value={viewCount} />

          <div className="relative flex flex-col justify-between overflow-hidden rounded-xl bg-trust-blue-900 p-6 text-white">
            <div className="absolute -right-4 -top-4 opacity-10">
              <span className="material-symbols-outlined text-[120px]">verified_user</span>
            </div>
            <div className="relative z-10">
              <p className="label-md text-gray-300">Profile Completion</p>
              <p className="headline-md mt-1 font-bold">{completion ?? '…'}%</p>
              <div className="mt-4 h-2.5 w-full rounded-full bg-gray-700">
                <div
                  className="h-2.5 rounded-full bg-growth-emerald-500"
                  style={{ width: `${completion ?? 0}%` }}
                />
              </div>
              <Link href="/agent/profile" className="label-sm mt-4 inline-block text-secondary-fixed hover:underline">
                Complete profile →
              </Link>
            </div>
          </div>
        </div>

        <div>
          <h3 className="headline-md mb-6 font-bold text-primary">Your Listings</h3>

          {error && <p className="body-md text-error">{error}</p>}

          {listings === null && !error && <PageLoader label="Loading your listings…" />}

          {listings?.length === 0 && (
            <div className="elevation-1 rounded-lg border-dashed p-10 text-center">
              <p className="body-md mb-stack-md text-on-surface-variant">
                You haven&apos;t listed a property yet. Describe one in your own words and let AI
                structure it for you.
              </p>
              <Link href="/agent/listings/new" className="btn-primary">
                Create your first listing
              </Link>
            </div>
          )}

          {listings && listings.length > 0 && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-gutter lg:grid-cols-3">
              {listings.map((listing) => (
                <ListingCard
                  key={listing._id}
                  listing={listing}
                  onDeleted={(id) => setListings((prev) => prev?.filter((l) => l._id !== id) ?? prev)}
                  onChange={(updated) =>
                    setListings((prev) => prev?.map((l) => (l._id === updated._id ? updated : l)) ?? prev)
                  }
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </AgentLayout>
  );
}

const STATUS_META: Record<Property['status'], { label: string; icon: string; className: string }> = {
  active: { label: 'Live', icon: 'fiber_manual_record', className: 'text-growth-emerald-500' },
  pending_review: { label: 'In review', icon: 'schedule', className: 'text-tertiary-container' },
  rejected: { label: 'Rejected', icon: 'cancel', className: 'text-error' },
  draft: { label: 'Draft', icon: 'edit_document', className: 'text-on-surface-variant' },
  inactive: { label: 'Unavailable', icon: 'visibility_off', className: 'text-error' },
};

// An unavailable listing is labelled by *why* (Sold / Rented / Unavailable)
// rather than a generic "Inactive".
const UNAVAILABLE_LABEL = { sold: 'Sold', rented: 'Rented', withdrawn: 'Unavailable', removed: 'Removed' } as const;

function ListingCard({
  listing,
  onChange,
  onDeleted,
}: {
  listing: Property;
  onChange: (updated: Property) => void;
  onDeleted: (id: string) => void;
}) {
  async function handleDelete() {
    const confirmed = window.confirm(
      `Delete "${listing.title}"?\n\nThe listing and its view statistics will be removed for good. It still counts toward this month's listing limit. To only hide it, use "Mark unavailable" instead.`,
    );
    if (!confirmed) return;
    try {
      await api.deleteListing(listing._id);
      onDeleted(listing._id);
    } catch (err) {
      window.alert(err instanceof ApiClientError ? err.message : 'Could not delete this listing.');
    }
  }

  const base = STATUS_META[listing.status];
  const status =
    listing.status === 'inactive'
      ? { ...base, label: UNAVAILABLE_LABEL[listing.unavailableReason ?? 'withdrawn'] }
      : base;
  const photo = listing.media[0];

  return (
    <div className="group overflow-hidden rounded-xl border border-border-gray-200 bg-surface-container-lowest transition-shadow duration-300 hover:shadow-lg">
      <div className={`relative aspect-video bg-surface-gray-50 ${listing.status === 'inactive' ? 'opacity-60' : ''}`}>
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element -- agent-uploaded photos, not from a next/image-configured domain
          <img src={photo} alt={listing.title} className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full w-full items-center justify-center">
            <span className="material-symbols-outlined text-[48px] text-surface-tint">image_not_supported</span>
          </div>
        )}
        <div
          className={`absolute right-2 top-2 flex items-center gap-1 rounded bg-white/90 px-2 py-1 text-label-sm backdrop-blur-sm ${status.className}`}
        >
          <span className="material-symbols-outlined text-[14px]">{status.icon}</span>
          {status.label}
        </div>
      </div>
      <div className="p-4">
        <p className="headline-md mb-1 font-bold text-primary">
          {formatMoney(headlinePrice(listing).amount, listing.price.currency)}
        </p>
        <p className="body-md mb-3 text-on-surface-variant">{listing.title}</p>
        {listing.status === 'rejected' && (
          <p className="label-sm mb-3 rounded bg-error/10 p-2 text-error">Why it was rejected: {listing.rejectionReason}</p>
        )}
        {listing.status === 'pending_review' && (
          <p className="label-sm mb-3 text-on-surface-variant">Waiting for approval, usually within 24 hours.</p>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-gray-100 pt-3">
          <span className="label-sm text-on-surface-variant">
            {listing.location.city} · {new Date(listing.createdAt).toLocaleDateString()}
          </span>
          <div className="flex items-center gap-3">
            <ListingAvailabilityButton listing={listing} onChange={onChange} />
            <Link
              href={`/agent/listings/${listing._id}/edit`}
              title="Edit listing"
              className="flex items-center gap-1 rounded border border-border-gray-200 px-2 py-1 text-label-sm text-trust-blue-900 transition-colors hover:bg-surface-container-high"
            >
              <span className="material-symbols-outlined text-[16px]">edit</span>
              Edit
            </Link>
            {listing.unavailableReason !== 'removed' && (
              <button
                type="button"
                onClick={handleDelete}
                title="Delete listing"
                className="flex items-center gap-1 rounded border border-border-gray-200 px-2 py-1 text-label-sm text-error transition-colors hover:bg-surface-container-high"
              >
                <span className="material-symbols-outlined text-[16px]">delete</span>
                Delete
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
