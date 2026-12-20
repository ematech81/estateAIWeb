import type { ReactNode } from 'react';
import {
  FEE_FIELDS,
  FEE_LABELS,
  LISTING_TYPES,
  PRICE_PERIODS,
  PROPERTY_TYPES,
  feeKeys,
  formFees,
  formPeriod,
  totalPackage,
  type FormState,
} from '@/lib/listingForm';
import { formatMoney } from '@/lib/money';
import { NIGERIAN_STATES } from '@/lib/states';
import type { ListingType, PricePeriod, PropertyType } from '@/types/property';

// Shared by the create wizard and the edit page — one field set, one layout.
export function DetailsForm({
  form,
  updateField,
  children,
}: {
  form: FormState;
  updateField: <K extends keyof FormState>(key: K, value: FormState[K]) => void;
  children?: ReactNode;
}) {
  const isRent = form.listingType === 'rent';
  const rentIsYearly = isRent && formPeriod(form) === 'yearly';
  const fees = formFees(form);
  const currency = form.priceCurrency || 'NGN';
  const total = totalPackage(Number(form.priceAmount) || 0, fees, form.listingType);
  // Rent always shows the total; sale and shortlet only once there's an extra fee.
  const showTotal = isRent || Boolean(fees.other);
  const echo = (value: string) => (Number(value) >= 1000 ? formatMoney(Number(value), currency) : undefined);

  return (
    <div className="flex flex-col gap-8 rounded-xl border border-border-gray-200 bg-surface-container-lowest p-4 shadow-sm sm:p-stack-lg">
      <Section title="The property">
        <Field label="Title" value={form.title} onChange={(v) => updateField('title', v)} />
        <label className="label-md flex flex-col gap-1 text-on-surface-variant">
          Description
          <textarea
            value={form.description}
            onChange={(e) => updateField('description', e.target.value)}
            rows={4}
            className="input-standard"
          />
        </label>
        <div className="grid grid-cols-1 gap-stack-md sm:grid-cols-2">
          <Select
            label="Listing type"
            value={form.listingType}
            options={LISTING_TYPES}
            onChange={(v) => updateField('listingType', v as ListingType)}
          />
          <Select
            label="Property type"
            value={form.propertyType}
            options={PROPERTY_TYPES}
            onChange={(v) => updateField('propertyType', v as PropertyType)}
          />
        </div>
      </Section>

      <Section title="Price">
        <div className="grid grid-cols-1 gap-stack-md sm:grid-cols-3">
          <Field
            label={rentIsYearly ? 'Rent per annum' : isRent ? 'Rent' : 'Price'}
            type="number"
            value={form.priceAmount}
            hint={echo(form.priceAmount)}
            onChange={(v) => updateField('priceAmount', v)}
          />
          <Field label="Currency" value={form.priceCurrency} onChange={(v) => updateField('priceCurrency', v)} />
          {/* Rent is per annum, so there is nothing to pick unless a listing quotes it another way. */}
          {!rentIsYearly && (
            <Select
              label="Period"
              value={form.pricePeriod}
              options={PRICE_PERIODS}
              onChange={(v) => updateField('pricePeriod', v as PricePeriod)}
            />
          )}
        </div>
        <div className="grid grid-cols-1 gap-stack-md sm:grid-cols-2">
          {feeKeys(form.listingType).map((key) => (
            <Field
              key={key}
              label={`${FEE_LABELS[key]} (optional)`}
              type="number"
              value={form[FEE_FIELDS[key]]}
              hint={echo(form[FEE_FIELDS[key]])}
              onChange={(v) => updateField(FEE_FIELDS[key], v)}
            />
          ))}
        </div>
        {showTotal && (
          <div className="rounded-xl border-2 border-secondary bg-secondary/5 p-4">
            <p className="label-md text-trust-blue-900">Total package</p>
            <p className="headline-lg font-bold text-secondary">{formatMoney(total, currency)}</p>
            <p className="label-sm text-on-surface-variant">{isRent ? 'Rent plus the fees above' : 'Price plus other fees'}</p>
          </div>
        )}
      </Section>

      <Section title="Location">
        <div className="grid grid-cols-1 gap-stack-md sm:grid-cols-2">
          {/* Not Nigeria-only — an agent anywhere can list a property in any
              country (e.g. a Nigerian agent listing a property in the US). */}
          <Field label="Country" value={form.country} onChange={(v) => updateField('country', v)} />
          <Field label="City" value={form.city} onChange={(v) => updateField('city', v)} />
          <Field label="Area / District" value={form.district} onChange={(v) => updateField('district', v)} />
          <Field label="State" value={form.state} list="states" onChange={(v) => updateField('state', v)} />
          <datalist id="states">
            {NIGERIAN_STATES.map((state) => (
              <option key={state} value={state} />
            ))}
          </datalist>
          <Field label="Address" value={form.address} onChange={(v) => updateField('address', v)} />
        </div>
      </Section>

      <Section title="Features">
        <div className="grid grid-cols-1 gap-stack-md sm:grid-cols-3">
          <Field label="Bedrooms" type="number" value={form.bedrooms} onChange={(v) => updateField('bedrooms', v)} />
          <Field label="Bathrooms" type="number" value={form.bathrooms} onChange={(v) => updateField('bathrooms', v)} />
          <Field label="Size (sqm)" type="number" value={form.sizeSqm} onChange={(v) => updateField('sizeSqm', v)} />
        </div>
        <Field label="Amenities (comma-separated)" value={form.amenities} onChange={(v) => updateField('amenities', v)} />
      </Section>

      {children}
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-stack-md">
      <h2 className="flex items-center gap-2 text-[18px] font-extrabold text-trust-blue-900 sm:text-[20px]">
        <span className="h-5 w-1 rounded bg-secondary" />
        {title}
      </h2>
      {children}
    </section>
  );
}

export function Field({
  label,
  value,
  onChange,
  type = 'text',
  hint,
  list,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  hint?: string;
  list?: string;
}) {
  return (
    <label className="label-md flex flex-col gap-1 text-on-surface-variant">
      {label}
      <input
        type={type}
        min={type === 'number' ? 0 : undefined}
        list={list}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="input-standard"
      />
      {hint && <span className="label-sm text-on-surface-variant">{hint}</span>}
    </label>
  );
}

export function Select({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: string[];
  onChange: (v: string) => void;
}) {
  return (
    <label className="label-md flex flex-col gap-1 text-on-surface-variant">
      {label}
      <select value={value} onChange={(e) => onChange(e.target.value)} className="input-standard">
        <option value="">Select…</option>
        {options.map((opt) => (
          <option key={opt} value={opt}>
            {opt.replace('_', ' ')}
          </option>
        ))}
      </select>
    </label>
  );
}
