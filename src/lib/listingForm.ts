import type {
  CreateListingInput,
  ListingDraft,
  ListingType,
  PricePeriod,
  Property,
  PropertyFees,
  PropertyType,
} from '@/types/property';

// Shared by the create wizard (app/agent/listings/new) and the edit page
// (app/agent/listings/[id]/edit) — one form shape, one validation rule, one
// payload builder, so the two don't quietly drift apart.

export const LISTING_TYPES: ListingType[] = ['rent', 'sale', 'shortlet'];
export const PROPERTY_TYPES: PropertyType[] = [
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
export const REVIEW_NOTICE = 'Our team reviews every property before it goes live. This takes up to 24 hours.';

export const FEE_LABELS: Record<keyof PropertyFees, string> = {
  agency: 'Agency fee',
  legal: 'Legal fee',
  caution: 'Caution deposit',
  other: 'Other fees',
};

export function feeKeys(listingType: ListingType | ''): (keyof PropertyFees)[] {
  return listingType === 'rent' ? ['agency', 'legal', 'caution', 'other'] : ['other'];
}

export function totalPackage(price: number, fees: PropertyFees | undefined, listingType: ListingType | ''): number {
  return feeKeys(listingType).reduce((sum, key) => sum + (fees?.[key] ?? 0), price);
}

// What a card shows: the total package when there are extra fees, otherwise the
// price and how often it is paid.
export function headlinePrice(listing: { price: { amount: number; period: PricePeriod }; fees?: PropertyFees; listingType: ListingType }) {
  const amount = totalPackage(listing.price.amount, listing.fees, listing.listingType);
  return { amount, suffix: amount > listing.price.amount ? 'total package' : `/ ${listing.price.period.replace('_', ' ')}` };
}

export const FEE_FIELDS = { agency: 'agencyFee', legal: 'legalFee', caution: 'cautionFee', other: 'otherFee' } as const;

export function feesToForm(fees: ListingDraft['fees']) {
  const text = (value?: number | null) => (value ? String(value) : '');
  return { agencyFee: text(fees?.agency), legalFee: text(fees?.legal), cautionFee: text(fees?.caution), otherFee: text(fees?.other) };
}

// Only the fees that apply to this listing type, and only those filled in.
export function formFees(form: FormState): PropertyFees {
  const fees: PropertyFees = {};
  for (const key of feeKeys(form.listingType)) {
    const amount = Number(form[FEE_FIELDS[key]]);
    if (amount > 0) fees[key] = amount;
  }
  return fees;
}

// Rent is quoted per annum unless the listing already says otherwise.
export function formPeriod(form: FormState): PricePeriod | '' {
  return form.pricePeriod || (form.listingType === 'rent' ? 'yearly' : '');
}

export const PRICE_PERIODS: PricePeriod[] = ['yearly', 'monthly', 'one_time', 'nightly'];

// Editable form state — strings everywhere so empty inputs are representable,
// converted/validated into CreateListingInput only at submit time. The
// deterministic checks that actually enforce hard constraints live
// server-side (listing.validation.ts); this is just a friendlier UI shape.
export interface FormState {
  title: string;
  description: string;
  listingType: ListingType | '';
  propertyType: PropertyType | '';
  priceAmount: string;
  priceCurrency: string;
  pricePeriod: PricePeriod | '';
  agencyFee: string;
  legalFee: string;
  cautionFee: string;
  otherFee: string;
  country: string;
  state: string;
  city: string;
  district: string;
  address: string;
  bedrooms: string;
  bathrooms: string;
  sizeSqm: string;
  amenities: string; // comma-separated in the UI
}

export function validateRequired(form: FormState): string | null {
  if (!form.title.trim()) return 'Title is required.';
  if (!form.description.trim()) return 'Description is required.';
  if (!form.listingType) return 'Please select a listing type.';
  if (!form.propertyType) return 'Please select a property type.';
  if (!form.priceAmount || Number(form.priceAmount) <= 0) return 'Please enter a valid price.';
  if (!formPeriod(form)) return 'Please select a price period.';
  if (!form.city.trim()) return 'City is required.';
  return null;
}

// Customers must be able to see the property, so a listing needs at least this
// many photos. The API enforces the same number (listing.validation.ts).
export const MIN_PHOTOS = 2;

export function validatePhotos(count: number): string | null {
  if (count >= MIN_PHOTOS) return null;
  return `Add at least ${MIN_PHOTOS} photos so customers can see the property. You have added ${count}.`;
}

export function formToCreateInput(form: FormState, mediaUrls: string[]): CreateListingInput {
  return {
    title: form.title,
    description: form.description,
    listingType: form.listingType as ListingType,
    propertyType: form.propertyType as PropertyType,
    price: {
      amount: Number(form.priceAmount),
      currency: form.priceCurrency,
      period: formPeriod(form) as PricePeriod,
    },
    fees: formFees(form),
    location: {
      country: form.country,
      state: form.state || undefined,
      city: form.city,
      district: form.district || undefined,
      address: form.address || undefined,
    },
    specifications: {
      bedrooms: form.bedrooms ? Number(form.bedrooms) : undefined,
      bathrooms: form.bathrooms ? Number(form.bathrooms) : undefined,
      sizeSqm: form.sizeSqm ? Number(form.sizeSqm) : undefined,
      amenities: form.amenities
        .split(',')
        .map((a) => a.trim())
        .filter(Boolean),
    },
    media: mediaUrls,
  };
}

// For the edit page — an existing listing's fields are all already
// concrete (unlike a nullable AI draft), so this is a straight
// number/array → string conversion, no defaulting logic needed.
export function propertyToForm(listing: Property): FormState {
  return {
    title: listing.title,
    description: listing.description,
    listingType: listing.listingType,
    propertyType: listing.propertyType,
    priceAmount: listing.price.amount.toString(),
    priceCurrency: listing.price.currency,
    pricePeriod: listing.price.period,
    ...feesToForm(listing.fees),
    country: listing.location.country,
    state: listing.location.state ?? '',
    city: listing.location.city,
    district: listing.location.district ?? '',
    address: listing.location.address ?? '',
    bedrooms: listing.specifications.bedrooms?.toString() ?? '',
    bathrooms: listing.specifications.bathrooms?.toString() ?? '',
    sizeSqm: listing.specifications.sizeSqm?.toString() ?? '',
    amenities: listing.specifications.amenities.join(', '),
  };
}
