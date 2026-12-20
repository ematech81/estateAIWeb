'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, ApiClientError, type SavedSearch, type SavedSearchFilters } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { AgentLayout } from '@/components/layout/AgentLayout';
import { PageLoader } from '@/components/ui/PageLoader';
import { stateLabel } from '@/lib/states';

function describe(f: SavedSearchFilters): string {
  const money = (n: number) => `₦${n.toLocaleString()}`;
  const price =
    f.minPrice != null || f.maxPrice != null
      ? `${money(f.minPrice ?? 0)} – ${f.maxPrice != null ? money(f.maxPrice) : 'any'}`
      : undefined;
  return [f.q ? `“${f.q}”` : undefined, f.propertyType?.replace(/_/g, ' '), f.city, f.state ? stateLabel(f.state) : undefined, price]
    .filter(Boolean)
    .join(' · ');
}

const toQuery = (filters: SavedSearchFilters) =>
  Object.fromEntries(Object.entries(filters).filter(([, v]) => v !== undefined && v !== null).map(([k, v]) => [k, String(v)]));

export default function SavedSearchesPage() {
  const router = useRouter();
  const { isAuthenticated, isLoading } = useAuth();
  const [searches, setSearches] = useState<SavedSearch[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fail = (err: unknown) => setError(err instanceof ApiClientError ? err.message : 'Something went wrong.');

  useEffect(() => {
    if (isLoading) return;
    if (!isAuthenticated) return router.push('/login');
    api
      .getSavedSearches()
      .then((res) => setSearches(res.searches))
      .catch((err) => {
        setSearches([]);
        fail(err);
      });
  }, [isLoading, isAuthenticated, router]);

  async function toggle(search: SavedSearch) {
    setError(null);
    try {
      const res = await api.setSavedSearchAlerts(search._id, !search.alerts);
      setSearches((prev) => prev?.map((s) => (s._id === search._id ? res.search : s)) ?? prev);
    } catch (err) {
      fail(err);
    }
  }

  async function remove(search: SavedSearch) {
    setError(null);
    try {
      await api.deleteSavedSearch(search._id);
      setSearches((prev) => prev?.filter((s) => s._id !== search._id) ?? prev);
    } catch (err) {
      fail(err);
    }
  }

  return (
    <AgentLayout>
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-stack-md px-margin-mobile py-stack-lg md:px-gutter">
        <h1 className="headline-lg-mobile md:headline-lg text-trust-blue-900">Saved searches</h1>
        {error && <p className="body-md text-error">{error}</p>}
        {searches === null && <PageLoader label="Loading…" />}
        {searches?.length === 0 && !error && (
          <p className="body-md text-on-surface-variant">
            Nothing saved yet. <Link href="/" className="underline">Search for a property</Link> and choose Save Search.
          </p>
        )}
        {searches?.map((search) => (
          <div key={search._id} className="flex flex-col gap-3 rounded-xl border border-border-gray-200 bg-surface-container-lowest p-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="body-md font-semibold text-on-surface">{describe(search.filters)}</p>
            <div className="flex shrink-0 flex-wrap items-center gap-3">
              <label className="label-md flex items-center gap-2 text-on-surface-variant">
                <input type="checkbox" checked={search.alerts} onChange={() => toggle(search)} />
                Email alerts
              </label>
              <Link href={{ pathname: '/', query: toQuery(search.filters) }} className="btn-tertiary">
                View
              </Link>
              <button type="button" onClick={() => remove(search)} className="label-md text-error">
                Delete
              </button>
            </div>
          </div>
        ))}
      </div>
    </AgentLayout>
  );
}
