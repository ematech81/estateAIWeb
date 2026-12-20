'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { PropertyCard } from '@/components/property/PropertyCard';
import { api } from '@/lib/api';
import type { PublicProperty } from '@/types/property';

// Up to 10 listings from subscribers. Renders nothing when there are none.
export function FeaturedCarousel() {
  const [listings, setListings] = useState<PublicProperty[]>([]);
  const track = useRef<HTMLDivElement>(null);

  useEffect(() => {
    api
      .searchListings({ featured: true, limit: 10 })
      // The filter keeps free listings out even against an older API.
      .then((res) => setListings(res.listings.filter((l) => l.featured)))
      .catch(() => {});
  }, []);

  if (listings.length === 0) return null;

  function scroll(direction: 1 | -1) {
    track.current?.scrollBy({ left: direction * track.current.clientWidth * 0.9, behavior: 'smooth' });
  }

  const arrow =
    'material-symbols-outlined hidden rounded-full border border-border-gray-200 bg-surface-container-lowest p-2 text-trust-blue-900 hover:bg-surface-container-high md:block';

  return (
    <section aria-label="Featured properties" className="w-full rounded-2xl bg-surface-container p-4 sm:p-6">
      <div className="mb-4 flex items-end justify-between gap-3">
        <div>
          <h2 className="headline-md flex items-center gap-2 text-trust-blue-900">
            <span className="material-symbols-outlined text-tertiary-container">star</span>
            Featured properties
          </h2>
          <p className="label-sm text-on-surface-variant">From our subscribed agents and owners</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button type="button" onClick={() => scroll(-1)} aria-label="Previous featured properties" className={arrow}>
            chevron_left
          </button>
          <button type="button" onClick={() => scroll(1)} aria-label="Next featured properties" className={arrow}>
            chevron_right
          </button>
          <Link href="/featured" className="label-md font-bold text-secondary hover:underline">
            See all
          </Link>
        </div>
      </div>
      <div ref={track} className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2">
        {listings.map((listing) => (
          <div key={listing._id} className="flex w-[85%] shrink-0 snap-start sm:w-[340px] [&>article]:w-full">
            <PropertyCard listing={listing} />
          </div>
        ))}
      </div>
    </section>
  );
}
