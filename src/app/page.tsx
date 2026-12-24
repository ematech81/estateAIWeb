'use client';

import { ListPropertyLink } from '@/components/agent/ListPropertyLink';
import { FormEvent, ReactNode, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { PageLoader } from '@/components/ui/PageLoader';
import { LoadingButton } from '@/components/ui/LoadingButton';
import { Pagination } from '@/components/ui/Pagination';
import { PropertyCard } from '@/components/property/PropertyCard';
import { FeaturedCarousel } from '@/components/property/FeaturedCarousel';
import { StateFilter } from '@/components/property/StateFilter';
import { api, ApiClientError, type MatchTier, type SavedSearchFilters, type SearchListingsResponse } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { useRouter } from 'next/navigation';
import type { PropertyType, PublicProperty } from '@/types/property';

// Phase 2 consumer search homepage — supersedes the earlier Phase 1
// agent-recruitment "/" page per an explicit decision to open consumer
// search now rather than wait for full Nigerian inventory density (see
// AI_Property_Finder_Master_Build_Prompt_v2.md Section 5 for the sequencing
// this deliberately moves ahead of).
//
// Known gaps, called out rather than faked:
// - Search does plain text/city matching (api/listing.service.ts), not the
//   AI relevance-ranking "matching engine" from Section 9 — that isn't
//   built yet, so there's no per-listing match-score badge here.
// - "Verified Listing" only renders when the listing's agent actually has
//   verificationStatus "verified" — true for nobody yet, since there's no
//   verification flow built. Never fabricated.
// - Price Range/min/max filtering is not currency-aware — it filters the
//   raw price.amount regardless of currency, which only makes sense given
//   how differently-scaled NGN and USD listings are. A future improvement,
//   not hidden.
// - There's no external data source anymore (a RentCast integration was
//   built and then deliberately removed) — "international" now just means
//   a real registered agent listed a real property outside Nigeria through
//   this same flow, filtered on location.country.
const PAGE_SIZE = 12;
const PROPERTY_TYPES: PropertyType[] = [
  'apartment',
  'duplex',
  'bungalow',
  'terrace',
  'detached_house',
  'semi_detached_house',
  'land',
  'commercial',
  'other',
];

interface SearchOverrides {
  page?: number;
  q?: string;
  city?: string;
  state?: string;
  propertyType?: PropertyType | '';
  minPrice?: string;
  maxPrice?: string;
}

export default function HomePage() {
  const [query, setQuery] = useState('');
  // International is shown as "coming soon", as on mobile, and never filters.
  const [showSoon, setShowSoon] = useState(false);
  const [cityFilter, setCityFilter] = useState('');
  const [stateFilter, setStateFilter] = useState('');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const { isAuthenticated, isLoading: authLoading, user } = useAuth();
  const router = useRouter();
  const [propertyTypeFilter, setPropertyTypeFilter] = useState<PropertyType | ''>('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');

  const [listings, setListings] = useState<PublicProperty[] | null>(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  // How closely the results match what was typed (see MatchTier in lib/api).
  const [matchTier, setMatchTier] = useState<MatchTier>('exact');
  const [parsed, setParsed] = useState<SearchListingsResponse['parsed']>(undefined);
  const [error, setError] = useState<string | null>(null);
  // Separate from `listings === null` (the very first load): tracks a
  // re-search too, so hitting "Search" again with existing results still
  // shows feedback instead of the page appearing to do nothing.
  const [searching, setSearching] = useState(false);
  const resultsRef = useRef<HTMLElement>(null);
  const searchBoxRef = useRef<HTMLTextAreaElement>(null);
  // Each search gets a number; only the newest one may update the screen.
  const latestRequest = useRef(0);

  useEffect(() => {
    // A saved search opens this page with its filters in the address.
    const saved = new URLSearchParams(window.location.search);
    const type = saved.get('propertyType') as PropertyType | null;
    fetchListings({
      q: saved.get('q') ?? undefined,
      state: saved.get('state') ?? undefined,
      city: saved.get('city') ?? undefined,
      propertyType: type ?? undefined,
      minPrice: saved.get('minPrice') ?? undefined,
      maxPrice: saved.get('maxPrice') ?? undefined,
    });
    if (saved.get('q')) setQuery(saved.get('q') as string);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // "Save Search" keeps the current search; "Get Alerts" also emails matches.
  async function saveCurrentSearch(alerts: boolean) {
    if (!isAuthenticated) return router.push('/login');
    const filters: SavedSearchFilters = {
      q: query.trim() || undefined,
      state: stateFilter || undefined,
      city: cityFilter.trim() || undefined,
      propertyType: propertyTypeFilter || undefined,
      minPrice: minPrice ? Number(minPrice) : undefined,
      maxPrice: maxPrice ? Number(maxPrice) : undefined,
    };
    if (Object.values(filters).every((v) => v === undefined)) return setNotice('Type a search or pick a filter first.');
    setSaving(true);
    setNotice(null);
    try {
      await api.saveSearch({ filters, alerts });
      setNotice(
        !alerts
          ? 'Search saved. Find it under Saved searches in your dashboard.'
          : user?.emailVerified === false
            ? 'Saved. Verify your email to receive alerts.'
            : 'Alerts on. We’ll email you new matches.',
      );
    } catch (err) {
      setNotice(err instanceof ApiClientError ? err.message : 'Could not save this search.');
    } finally {
      setSaving(false);
    }
  }

  // Accepts overrides rather than only reading state, so a click handler
  // (e.g. switching tabs) can search with the new value immediately instead
  // of racing the next render — React state updates aren't visible in the
  // same synchronous callback that set them.
  async function fetchListings(overrides: SearchOverrides = {}) {
    const params = {
      q: overrides.q ?? query,
      city: overrides.city ?? cityFilter,
      state: overrides.state ?? stateFilter,
      propertyType: overrides.propertyType ?? propertyTypeFilter,
      minPrice: overrides.minPrice ?? minPrice,
      maxPrice: overrides.maxPrice ?? maxPrice,
      page: overrides.page ?? 1,
    };

    const requestId = ++latestRequest.current;
    const isLatest = () => requestId === latestRequest.current;

    setError(null);
    setSearching(true);
    try {
      const res = await api.searchListings({
        q: params.q.trim() || undefined,
        city: params.city.trim() || undefined,
        state: params.state || undefined,
        propertyType: params.propertyType || undefined,
        minPrice: params.minPrice ? Number(params.minPrice) : undefined,
        maxPrice: params.maxPrice ? Number(params.maxPrice) : undefined,
        page: params.page,
        limit: PAGE_SIZE,
      });
      if (!isLatest()) return;
      setListings(res.listings);
      setPage(res.page);
      setTotalPages(res.totalPages);
      setTotal(res.total);
      setMatchTier(res.matchTier ?? 'exact');
      setParsed(res.parsed);
    } catch (err) {
      if (!isLatest()) return;
      setError(err instanceof ApiClientError ? err.message : 'Could not load listings right now.');
      setListings([]);
      setTotalPages(1);
      setTotal(0);
      setMatchTier('none');
      setParsed(undefined);
    } finally {
      if (isLatest()) setSearching(false);
    }

    // Keep state in sync with whatever was actually just searched, so the
    // UI (filter badges, pagination) reflects reality.
    setCityFilter(params.city);
    setStateFilter(params.state);
    setPropertyTypeFilter(params.propertyType);
    setMinPrice(params.minPrice);
    setMaxPrice(params.maxPrice);
  }

  // A saved search puts its filters in the address; once the visitor clears the
  // search, a reload must not bring them back.
  function forgetAddressFilters() {
    if (window.location.search) window.history.replaceState(null, '', window.location.pathname);
  }

  // Empties the box and shows the normal list again (filters stay on).
  function clearSearchText() {
    setNotice(null);
    setQuery('');
    forgetAddressFilters();
    fetchListings({ q: '', page: 1 });
    searchBoxRef.current?.focus();
  }

  function handleSearch(e: FormEvent) {
    e.preventDefault();
    fetchListings({ page: 1 });
  }

  const hasFilters = !!(stateFilter || cityFilter || propertyTypeFilter || minPrice || maxPrice);

  function clearFilters() {
    setNotice(null);
    forgetAddressFilters();
    fetchListings({ state: '', city: '', propertyType: '', minPrice: '', maxPrice: '', page: 1 });
  }

  function handlePageChange(nextPage: number) {
    fetchListings({ page: nextPage });
    resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Header />

      <main className="container-app flex flex-grow flex-col gap-stack-lg py-stack-lg">
        {/* Hero search */}
        <section className="mx-auto flex w-full max-w-3xl flex-col items-center py-4 text-center sm:py-12 md:py-20">
          <h1 className="mb-4 text-headline-lg-mobile font-semibold text-trust-blue-900 md:text-headline-xl md:font-bold">
            Find Your Perfect Property with AI
          </h1>
          <p className="body-lg mb-10 max-w-2xl text-on-surface-variant">
            Search listings from property owners, agents and agencies, then contact them
            directly — starting in Nigeria, expanding worldwide.
          </p>
          <form onSubmit={handleSearch} className="ai-hero-search w-full">
            <div className="ai-hero-search-inner !items-stretch">
              <span className="material-symbols-outlined absolute left-4 top-4 text-growth-emerald-500">
                auto_awesome
              </span>
              <textarea
                ref={searchBoxRef}
                value={query}
                onChange={(e) => {
                  const next = e.target.value;
                  setQuery(next);
                  // Deleting the text by hand also brings the normal list back.
                  if (!next.trim() && query.trim()) {
                    forgetAddressFilters();
                    fetchListings({ q: '', page: 1 });
                  }
                }}
                onKeyDown={(e) => {
                  // Enter submits (matches a single-line search box's
                  // behavior); Shift+Enter still inserts a newline for
                  // anyone genuinely typing a multi-line description.
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    fetchListings({ page: 1 });
                  }
                }}
                placeholder="e.g., 3-bedroom apartment in Lekki, ₦5M - ₦8M, with a pool and 24/7 power"
                className="body-lg min-h-[150px] w-full resize-none border-none bg-transparent py-4 pl-11 pr-12 text-on-surface placeholder:text-outline-variant focus:outline-none focus:ring-0"
              />
              {query && (
                <button
                  type="button"
                  onClick={clearSearchText}
                  aria-label="Clear search"
                  className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full text-on-surface-variant transition-colors hover:bg-surface-container-high hover:text-trust-blue-900"
                >
                  <span className="material-symbols-outlined text-[20px]">close</span>
                </button>
              )}
              <LoadingButton
                type="submit"
                loading={searching}
                loadingText="Searching…"
                variant="primary"
                className="absolute bottom-4 right-4 gap-2"
              >
                Search
                <span className="material-symbols-outlined text-[18px]">search</span>
              </LoadingButton>
            </div>
          </form>
        </section>

        {/* Hidden once someone is searching, so their results come first. */}
        {!query && !hasFilters && (
          <FeaturedCarousel />
        )}

        {/* Filters */}
        <section className="flex w-full flex-col items-center justify-between gap-4 border-b border-border-gray-200 pb-stack-md md:flex-row">
          <div className="flex w-full flex-wrap gap-3 md:w-auto">
            <StateFilter value={stateFilter} onChange={(state) => fetchListings({ state, page: 1 })} />

            <FilterDropdown label="Location" active={!!cityFilter} activeLabel={cityFilter}>
              {(close) => (
                <ApplyFilterPanel
                  initialValue={cityFilter}
                  placeholder="e.g. Lekki, Austin…"
                  onApply={(value) => {
                    fetchListings({ city: value, page: 1 });
                    close();
                  }}
                />
              )}
            </FilterDropdown>

            <FilterDropdown
              label="Price Range"
              active={!!(minPrice || maxPrice)}
              activeLabel={
                minPrice || maxPrice
                  ? `${minPrice || '0'} – ${maxPrice || '∞'}`
                  : undefined
              }
            >
              {(close) => (
                <PriceRangePanel
                  initialMin={minPrice}
                  initialMax={maxPrice}
                  onApply={(min, max) => {
                    fetchListings({ minPrice: min, maxPrice: max, page: 1 });
                    close();
                  }}
                />
              )}
            </FilterDropdown>

            <select
              value={propertyTypeFilter}
              onChange={(e) => fetchListings({ propertyType: e.target.value as PropertyType | '', page: 1 })}
              className={
                propertyTypeFilter
                  ? 'label-md rounded border border-trust-blue-900 bg-surface-container-low px-4 py-2 text-trust-blue-900'
                  : 'label-md rounded border border-border-gray-200 bg-surface-container-lowest px-4 py-2 text-on-surface'
              }
            >
              <option value="">Property Type</option>
              {PROPERTY_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t.replace('_', ' ')}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setShowSoon(true)}
              aria-label="International listings, coming soon"
              className="label-md flex items-center gap-2 rounded border border-border-gray-200 bg-surface-container-lowest px-4 py-2 text-on-surface transition-colors hover:border-trust-blue-900"
            >
              <span className="material-symbols-outlined text-[18px]">public</span>
              International
              <span className="rounded-full bg-tertiary-container px-2 text-[10px] font-bold uppercase text-on-tertiary-container">
                Soon
              </span>
            </button>

            {hasFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="label-md flex items-center gap-1 rounded px-3 py-2 font-bold text-error hover:bg-error/10"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
                Clear
              </button>
            )}
          </div>
          <div className="flex w-full justify-end gap-3 md:w-auto">
            <button
              type="button"
              disabled={saving}
              onClick={() => saveCurrentSearch(false)}
              className="label-md flex items-center gap-2 rounded border border-border-gray-200 px-3 py-2 text-trust-blue-900 hover:bg-surface-container-high disabled:opacity-50"
            >
              <span className="material-symbols-outlined text-[18px]">bookmark_add</span>
              Save Search
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => saveCurrentSearch(true)}
              className="label-md flex items-center gap-2 rounded border border-secondary px-3 py-2 text-secondary hover:bg-secondary/10 disabled:opacity-50"
            >
              <span className="material-symbols-outlined text-[18px]">notifications_active</span>
              Get Alerts
            </button>
          </div>
        </section>

        {notice && (
          <p role="status" className="body-md text-center text-secondary">
            {notice}
          </p>
        )}

        {/* Results */}
        <section ref={resultsRef} className="w-full scroll-mt-24">
          <div className="mb-6 flex items-baseline justify-between">
            <h2 className="headline-md text-on-surface">Top Matches for You</h2>
            {!searching && total > 0 && (
              <span className="label-md text-on-surface-variant">{total.toLocaleString()} properties</span>
            )}
          </div>

          {(listings === null || searching) && <PageLoader label="Loading properties…" />}
          {error && !searching && <p className="body-md text-error">{error}</p>}

          {!searching && listings && listings.length === 0 && !error && (
            <EmptyResults
              hasFilters={hasFilters}
              onClearFilters={clearFilters}
              onExample={(text) => {
                setNotice(null);
                setQuery(text);
                fetchListings({ q: text, page: 1 });
              }}
            />
          )}

          {!searching && listings && listings.length > 0 && closeMatchMessage(matchTier, parsed) && (
            <p role="status" className="body-md mb-6 rounded-lg bg-surface-container p-4 text-on-surface-variant">
              {closeMatchMessage(matchTier, parsed)}
            </p>
          )}

          {!searching && listings && listings.length > 0 && (
            <>
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                {listings.map((listing) => (
                  <PropertyCard key={listing._id} listing={listing} />
                ))}
              </div>
              <Pagination page={page} totalPages={totalPages} onPageChange={handlePageChange} />
            </>
          )}
        </section>

        {/* Supply-side CTA — always shown (not the zero-results fallback,
            which stays neutral per Section 6: a genuine seeker hitting
            "become an agent" on an empty search is a dead end). Explicitly
            global now, not Nigeria-only. */}
        <section className="mt-8 flex w-full flex-col items-center justify-between gap-6 rounded-xl bg-surface-container p-8 md:flex-row">
          <div>
            <h3 className="headline-md mb-2 text-trust-blue-900">
              Can&apos;t find exactly what you need?
            </h3>
            <p className="body-md text-on-surface-variant">
              Our inventory is growing daily. Save your search to get notified — or if
              you&apos;re an agent or agency anywhere in the world, start listing properties
              today.
            </p>
          </div>
          <div className="flex w-full gap-4 md:w-auto">
            {authLoading ? (
              // Until we know whether someone is signed in, show neither set of buttons.
              <>
                <div aria-hidden className="h-12 w-full animate-pulse rounded bg-surface-container-high md:w-40" />
                <div aria-hidden className="h-12 w-full animate-pulse rounded bg-surface-container-high md:w-36" />
              </>
            ) : isAuthenticated ? (
              <>
                <Link
                  href="/agent/dashboard"
                  className="w-full rounded border border-trust-blue-900 bg-surface-container-lowest px-6 py-3 text-center text-label-md font-medium text-trust-blue-900 transition-colors hover:bg-surface-container-high md:w-auto"
                >
                  My Listings
                </Link>
                <ListPropertyLink className="btn-primary w-full md:w-auto">List Property</ListPropertyLink>
              </>
            ) : (
              <>
                <Link
                  href="/register"
                  className="w-full rounded border border-trust-blue-900 bg-surface-container-lowest px-6 py-3 text-center text-label-md font-medium text-trust-blue-900 transition-colors hover:bg-surface-container-high md:w-auto"
                >
                  Become an Agent
                </Link>
                <Link href="/register" className="btn-primary w-full md:w-auto">
                  List Property
                </Link>
              </>
            )}
          </div>
        </section>
      </main>

      <Footer />

      {showSoon && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4"
          onClick={() => setShowSoon(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="International listings, coming soon"
            className="w-full max-w-md rounded-xl bg-surface-container-lowest p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="headline-md mb-2 text-trust-blue-900">International listings — coming soon 🌍</h3>
            <p className="body-md mb-5 text-on-surface-variant">
              We&apos;re onboarding verified agents outside Nigeria. Until then, search Nigerian
              properties — our listing base is growing city by city.
            </p>
            <div className="flex flex-col gap-2">
              <Link href="/register" className="btn-primary text-center">
                List a property
              </Link>
              <button type="button" onClick={() => setShowSoon(false)} className="label-md py-2 text-on-surface-variant">
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// Small popover filter — click the button to reveal `children`, which
// receives a `close` callback to call once its own "Apply" fires.
function FilterDropdown({
  label,
  active,
  activeLabel,
  children,
}: {
  label: string;
  active: boolean;
  activeLabel?: string;
  children: (close: () => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={
          active
            ? 'label-md flex items-center gap-2 rounded border border-trust-blue-900 bg-surface-container-low px-4 py-2 text-trust-blue-900'
            : 'label-md flex items-center gap-2 rounded border border-border-gray-200 bg-surface-container-lowest px-4 py-2 text-on-surface transition-colors hover:border-trust-blue-900'
        }
      >
        {active && activeLabel ? `${label}: ${activeLabel}` : label}
        <span className="material-symbols-outlined text-[18px]">expand_more</span>
      </button>
      {open && (
        <div className="absolute left-0 top-full z-20 mt-2 w-64 rounded-lg border border-border-gray-200 bg-surface-container-lowest p-4 shadow-lg">
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}

function ApplyFilterPanel({
  initialValue,
  placeholder,
  onApply,
}: {
  initialValue: string;
  placeholder: string;
  onApply: (value: string) => void;
}) {
  const [value, setValue] = useState(initialValue);
  return (
    <div className="flex flex-col gap-stack-sm">
      <input
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder={placeholder}
        className="input-standard"
        autoFocus
      />
      <button type="button" onClick={() => onApply(value)} className="btn-primary !py-2">
        Apply
      </button>
    </div>
  );
}

function PriceRangePanel({
  initialMin,
  initialMax,
  onApply,
}: {
  initialMin: string;
  initialMax: string;
  onApply: (min: string, max: string) => void;
}) {
  const [min, setMin] = useState(initialMin);
  const [max, setMax] = useState(initialMax);
  return (
    <div className="flex flex-col gap-stack-sm">
      <input
        type="number"
        min={0}
        value={min}
        onChange={(e) => setMin(e.target.value)}
        placeholder="Min"
        className="input-standard"
        autoFocus
      />
      <input
        type="number"
        min={0}
        value={max}
        onChange={(e) => setMax(e.target.value)}
        placeholder="Max"
        className="input-standard"
      />
      <button type="button" onClick={() => onApply(min, max)} className="btn-primary !py-2">
        Apply
      </button>
    </div>
  );
}

const EXAMPLE_SEARCHES = ['3 bedroom apartment in Lekki', '2 bedroom in Ikeja', 'Self-contained in Yaba', 'Land in Abuja'];

// Said above results that are close to, but not exactly, what was typed.
function closeMatchMessage(tier: MatchTier, parsed: SearchListingsResponse['parsed']): string | null {
  const area = parsed?.location
    ? parsed.location.replace(/\b[a-z]/g, (c) => c.toUpperCase())
    : null;
  const beds = parsed?.bedrooms != null ? `${parsed.bedrooms}-bedroom` : null;
  const kind = parsed?.propertyType ? parsed.propertyType.replace(/_/g, ' ') : null;
  switch (tier) {
    case 'location_bedrooms':
      return area ? `No exact match for everything you typed. Showing ${beds ?? ''} properties in ${area}.`.replace('  ', ' ') : null;
    case 'location':
      if (!area) return null;
      return beds
        ? `No exact ${beds} matches in ${area}. Showing other properties in ${area}.`
        : `No exact match for everything you typed. Showing other properties in ${area}.`;
    case 'attributes': {
      const what = [beds, kind].filter(Boolean).join(' ');
      return `We couldn’t match everything you typed. Showing ${what ? what + ' ' : ''}listings from other areas.`;
    }
    case 'text':
      return 'No exact match. Showing properties that mention what you typed.';
    default:
      return null;
  }
}

function EmptyResults({
  hasFilters,
  onClearFilters,
  onExample,
}: {
  hasFilters: boolean;
  onClearFilters: () => void;
  onExample: (text: string) => void;
}) {
  return (
    <div className="elevation-1 rounded-lg p-10 text-center">
      <p className="headline-md mb-2 text-trust-blue-900">Awsh! No property found.</p>
      <p className="body-md mx-auto max-w-xl text-on-surface-variant">
        Try including the city or area, like “3 bedroom apartment in Lekki” or “2 bedroom in Ikeja”.
      </p>
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        {EXAMPLE_SEARCHES.map((example) => (
          <button
            key={example}
            type="button"
            onClick={() => onExample(example)}
            className="label-md rounded-full border border-border-gray-200 bg-surface-container-lowest px-4 py-2 text-trust-blue-900 transition-colors hover:border-trust-blue-900"
          >
            {example}
          </button>
        ))}
      </div>
      {hasFilters && (
        <p className="body-md mt-5 text-on-surface-variant">
          You also have filters on.{' '}
          <button type="button" onClick={onClearFilters} className="font-bold text-trust-blue-900 underline">
            Clear filters
          </button>
        </p>
      )}
      <p className="body-md mt-5 text-on-surface-variant">
        Or tap <strong>Save Search</strong> or <strong>Get Alerts</strong> above, and we’ll tell you when one comes up.
      </p>
    </div>
  );
}
