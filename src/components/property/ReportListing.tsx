'use client';

import { FormEvent, useState } from 'react';
import { LoadingButton } from '@/components/ui/LoadingButton';
import { api, ApiClientError } from '@/lib/api';

const REASONS = [
  ['scam', 'Suspected scam or fraud'],
  ['wrong_info', 'Wrong price or details'],
  ['unavailable', 'Already rented or sold'],
  ['duplicate', 'Duplicate listing'],
  ['offensive', 'Offensive content'],
  ['other', 'Something else'],
] as const;

export function ReportListing({ listingId }: { listingId: string }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [details, setDetails] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!reason) return setError('Choose a reason.');
    setError(null);
    setSending(true);
    try {
      await api.reportListing(listingId, { reason, details: details.trim() || undefined });
      setSent(true);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Could not send your report. Please try again.');
    } finally {
      setSending(false);
    }
  }

  if (sent) {
    return <p role="status" className="body-md text-secondary">Thank you. Our team will check this listing.</p>;
  }

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="label-md flex items-center gap-2 self-start text-error hover:underline">
        <span className="material-symbols-outlined text-[18px]">flag</span>
        Report this listing
      </button>
    );
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3 rounded-xl border border-border-gray-200 bg-surface-container-lowest p-4">
      <h2 className="headline-md text-on-surface">Report this listing</h2>
      <select value={reason} onChange={(e) => setReason(e.target.value)} className="input-standard" aria-label="Reason">
        <option value="">Choose a reason</option>
        {REASONS.map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>
      <textarea
        value={details}
        onChange={(e) => setDetails(e.target.value)}
        maxLength={1000}
        rows={3}
        placeholder="What happened? (optional)"
        className="input-standard"
      />
      {error && <p className="body-md text-error">{error}</p>}
      <div className="flex gap-3">
        <button type="button" onClick={() => setOpen(false)} className="label-md px-3 py-2 text-on-surface-variant">
          Cancel
        </button>
        <LoadingButton type="submit" loading={sending} loadingText="Sending…" variant="primary">
          Send report
        </LoadingButton>
      </div>
    </form>
  );
}
