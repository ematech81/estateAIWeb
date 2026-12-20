'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { PageLoader } from '@/components/ui/PageLoader';
import { Pagination } from '@/components/ui/Pagination';
import { PropertyCard } from '@/components/property/PropertyCard';
import { api, ApiClientError } from '@/lib/api';
import type { PublicProperty } from '@/types/property';

export default function FeaturedPage() {
  const [listings, setListings] = useState<PublicProperty[] | null>(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let current = true;
    setListings(null);
    setError(null);
    api
      .searchListings({ featured: true, page, limit: 12 })
      .then((res) => {
        if (!current) return;
        setListings(res.listings.filter((l) => l.featured));
        setTotalPages(res.totalPages);
      })
      .catch((err) => {
        if (!current) return;
        setError(err instanceof ApiClientError ? err.message : 'Could not load listings right now.');
        setListings([]);
      });
    return () => {
      current = false;
    };
  }, [page]);

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Header />
      <main className="container-app flex-grow py-stack-lg">
        <h1 className="headline-lg-mobile md:headline-lg text-trust-blue-900">Featured properties</h1>
        <p className="body-md mb-6 text-on-surface-variant">
          From our subscribed agents and owners.{' '}
          <Link href="/" className="font-semibold text-secondary hover:underline">
            See all properties
          </Link>
        </p>
        {listings === null && <PageLoader label="Loading properties…" />}
        {error && <p className="body-md text-error">{error}</p>}
        {listings?.length === 0 && !error && <p className="body-md text-on-surface-variant">No featured properties yet.</p>}
        {listings && listings.length > 0 && (
          <>
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {listings.map((listing) => (
                <PropertyCard key={listing._id} listing={listing} />
              ))}
            </div>
            <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
          </>
        )}
      </main>
      <Footer />
    </div>
  );
}
