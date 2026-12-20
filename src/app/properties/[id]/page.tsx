import { formatMoney } from '@/lib/money';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { Breadcrumb } from '@/components/ui/Breadcrumb';
import { PropertyGallery } from '@/components/property/PropertyGallery';
import { PropertyViewTracker } from '@/components/property/PropertyViewTracker';
import { ContactAgentButton } from '@/components/property/ContactAgentButton';
import { ReportListing } from '@/components/property/ReportListing';
import { getPublishedListingById } from '@/lib/publicPropertyApi';
import { FEE_LABELS, feeKeys, headlinePrice } from '@/lib/listingForm';
import type { PublicProperty } from '@/types/property';

type Params = Promise<{ id: string }>;

// Truncated so a long listing title doesn't blow out the breadcrumb row.
function truncate(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { id } = await params;
  const listing = await getPublishedListingById(id);
  if (!listing) {
    return { title: 'Property not found | EstateAI' };
  }

  const description = listing.description.slice(0, 160);
  return {
    title: `${listing.title} | EstateAI`,
    description,
    alternates: { canonical: `/properties/${listing._id}` },
    openGraph: {
      title: listing.title,
      description,
      type: 'website',
      images: listing.media[0] ? [listing.media[0]] : undefined,
    },
    // The one place "Google search appearance" (a Premium-only feature per
    // the pricing tiers) actually becomes real, not just a sort order —
    // Free/Basic listings are explicitly told not to be indexed.
    robots: listing.googleIndexable ? undefined : { index: false, follow: false },
  };
}

export default async function PropertyDetailPage({ params }: { params: Params }) {
  const { id } = await params;
  // Next dedupes identical fetch() calls made during the same request, so
  // this and generateMetadata's fetch above don't cost two real network
  // round-trips to the API.
  const listing = await getPublishedListingById(id);
  if (!listing) {
    notFound();
  }

  const money = (amount: number) => formatMoney(amount, listing.price.currency);
  const headline = headlinePrice(listing);
  const fees = feeKeys(listing.listingType).filter((key) => listing.fees?.[key]);
  const priceLabel = listing.listingType !== 'rent' ? 'Price' : listing.price.period === 'yearly' ? 'Rent per annum' : 'Rent';

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Header />
      <PropertyViewTracker propertyId={listing._id} />

      <main className="container-app flex-grow py-stack-lg pb-28 lg:pb-stack-lg">
        <Breadcrumb items={[{ label: 'Discover', href: '/' }, { label: truncate(listing.title, 60) }]} />

        <div className="grid grid-cols-1 gap-stack-lg lg:grid-cols-3">
          <div className="flex flex-col gap-stack-md lg:col-span-2">
            <PropertyGallery media={listing.media} title={listing.title} />

            <div>
              <div className="mb-2 flex flex-wrap items-center gap-3">
                {listing.agentVerified && (
                  <span className="badge-verified">
                    <span className="material-symbols-outlined text-[16px]">verified</span>
                    Verified Listing
                  </span>
                )}
                {listing.featured && (
                  <span className="badge-verified !border-tertiary-container !text-tertiary-container">
                    <span className="material-symbols-outlined text-[16px]">star</span>
                    Featured Lister
                  </span>
                )}
                <span className="badge-pending capitalize">{listing.listingType}</span>
              </div>
              <p className="text-[32px] font-extrabold leading-tight text-trust-blue-900 sm:text-[40px]">{money(headline.amount)}</p>
              <p className="label-md font-semibold text-secondary">{headline.suffix}</p>
              <h1 className="mt-2 text-[20px] font-bold text-on-surface sm:text-[24px]">{listing.title}</h1>
              <p className="label-md mt-1 flex items-center gap-1 text-on-surface-variant">
                <span className="material-symbols-outlined text-[16px]">location_on</span>
                {listing.location.city}
                {listing.location.district ? `, ${listing.location.district}` : ''}
                {listing.location.state ? `, ${listing.location.state}` : ''}
              </p>
            </div>

            <SpecsRow listing={listing} />

            {fees.length > 0 && (
              <section className="rounded-xl border border-border-gray-200 bg-surface-container-lowest p-4 sm:p-stack-lg">
                <h2 className="headline-md mb-3 text-on-surface">Cost breakdown</h2>
                <dl className="flex flex-col">
                  <FeeRow label={priceLabel} value={money(listing.price.amount)} />
                  {fees.map((key) => (
                    <FeeRow key={key} label={FEE_LABELS[key]} value={money(listing.fees?.[key] ?? 0)} />
                  ))}
                </dl>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-trust-blue-900 p-4 text-white">
                  <span className="label-md">Total package</span>
                  <span className="text-[22px] font-extrabold text-secondary-container">{money(headline.amount)}</span>
                </div>
              </section>
            )}

            <div>
              <h2 className="headline-md mb-2 text-on-surface">Description</h2>
              <p className="body-md whitespace-pre-line text-on-surface-variant">{listing.description}</p>
            </div>

            {listing.specifications.amenities.length > 0 && (
              <div>
                <h2 className="headline-md mb-2 text-on-surface">Amenities</h2>
                <div className="flex flex-wrap gap-2">
                  {listing.specifications.amenities.map((a) => (
                    <span key={a} className="badge-international">
                      {a}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <ReportListing listingId={listing._id} />
          </div>

          <div className="lg:sticky lg:top-24 lg:col-span-1 lg:self-start">
            <ContactAgentButton propertyId={listing._id} price={money(headline.amount)} priceNote={headline.suffix} />
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}

function SpecsRow({ listing }: { listing: PublicProperty }) {
  const { bedrooms, bathrooms, sizeSqm } = listing.specifications;
  const specs = [
    { icon: 'bed', value: bedrooms, label: 'Bedrooms' },
    { icon: 'bathtub', value: bathrooms, label: 'Bathrooms' },
    { icon: 'square_foot', value: sizeSqm, label: 'Sqm' },
  ].filter((s) => s.value != null);
  if (specs.length === 0) return null;

  return (
    <div className="grid grid-cols-3 gap-3">
      {specs.map((s) => (
        <div key={s.label} className="flex flex-col items-center rounded-xl border border-border-gray-200 bg-surface-container-lowest py-3">
          <span className="material-symbols-outlined text-secondary">{s.icon}</span>
          <span className="headline-md font-extrabold text-trust-blue-900">{s.value}</span>
          <span className="label-sm text-on-surface-variant">{s.label}</span>
        </div>
      ))}
    </div>
  );
}

function FeeRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4 border-b border-border-gray-200 py-2">
      <dt className="body-md text-on-surface-variant">{label}</dt>
      <dd className="body-md font-bold text-on-surface">{value}</dd>
    </div>
  );
}
