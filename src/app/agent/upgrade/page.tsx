'use client';

import { Suspense, useEffect, useState } from 'react';
import { trackEvent } from '@/lib/metaPixel';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { api, ApiClientError } from '@/lib/api';
import { AgentLayout } from '@/components/layout/AgentLayout';
import { LoadingButton } from '@/components/ui/LoadingButton';
import { PageLoader } from '@/components/ui/PageLoader';

// Mirrors api/src/config/plans.ts by hand — same convention as
// types/property.ts (no shared-types package yet, not needed at this
// size). Display-only; the backend's config is the actual source of truth
// for what gets enforced/priced.
type PlanTier = 'free' | 'basic' | 'premium';
const PLAN_DISPLAY: Record<PlanTier, { name: string; price: string; period: string; features: string[] }> = {
  free: {
    name: 'Free',
    // "NGN", not the ₦ symbol — matches every other price display in the
    // app (PropertyCard, dashboard, ...). The raw glyph renders with a
    // visible font glitch (looks like a strikethrough) at this size/weight
    // in the font this app uses, which is exactly why the rest of the app
    // already avoids it.
    price: 'NGN 0',
    period: 'forever',
    features: [
      '2 listings per month',
      'Standard placement in search results',
      'Limited statistics and performance (last 7 days)',
    ],
  },
  basic: {
    name: 'Basic',
    price: 'NGN 5,000',
    period: 'one-time, active 30 days',
    features: [
      '5 listings per month',
      'Priority placement in search results',
      '"Featured Lister" badge on your listings',
      'Full statistics and performance',
    ],
  },
  premium: {
    name: 'Premium',
    price: 'NGN 15,000',
    period: 'one-time, active 30 days',
    features: [
      'Unlimited listings',
      'Priority placement in search results',
      'Full statistics and performance',
      'New-listing emails to subscribed users',
      'Listings appear in Google search results',
    ],
  },
};

const PLAN_AMOUNT = { basic: 5000, premium: 15000 };
type PaymentState = 'checking' | 'success' | 'failed' | 'slow';
const STATUS_CHECKS = 6;
const STATUS_CHECK_GAP_MS = 3000;

// Once per payment, however often the return page is reloaded.
function trackPurchase(reference: string, plan: 'basic' | 'premium') {
  const key = `estateai_purchase_${reference}`;
  if (window.localStorage.getItem(key)) return;
  window.localStorage.setItem(key, '1');
  trackEvent('Purchase', { value: PLAN_AMOUNT[plan], currency: 'NGN' }, reference);
}

export default function UpgradePage() {
  return (
    <Suspense fallback={<PageLoader label="Loading…" />}>
      <UpgradeContent />
    </Suspense>
  );
}

function UpgradeContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { isAuthenticated, isLoading, user, setUser } = useAuth();
  const [checkingOut, setCheckingOut] = useState<PlanTier | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const reference = searchParams.get('reference');
  const [paymentState, setPaymentState] = useState<PaymentState>('checking');
  const [checkRun, setCheckRun] = useState(0);

  useEffect(() => {
    if (!isLoading && !isAuthenticated) router.push('/login');
  }, [isLoading, isAuthenticated, router]);

  // Coming back from KoraPay only means the buyer left checkout, not that the
  // payment went through, so ask the API until it gives an answer.
  useEffect(() => {
    if (!reference || !isAuthenticated) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    let attempts = 0;
    setPaymentState('checking');

    async function check() {
      attempts += 1;
      try {
        const { status, plan } = await api.getPaymentStatus(reference!);
        if (cancelled) return;
        if (status === 'success') {
          const res = await api.getMe();
          if (cancelled) return;
          setUser(res.user);
          setPaymentState('success');
          trackPurchase(reference!, plan);
          return;
        }
        if (status === 'failed') {
          setPaymentState('failed');
          return;
        }
      } catch {
        if (cancelled) return;
      }
      if (attempts >= STATUS_CHECKS) {
        setPaymentState('slow');
        return;
      }
      timer = setTimeout(check, STATUS_CHECK_GAP_MS);
    }

    void check();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [reference, isAuthenticated, setUser, checkRun]);

  async function handleSubscribe(plan: 'basic' | 'premium') {
    setError(null);
    setCheckingOut(plan);
    try {
      const { checkoutUrl } = await api.initiateCheckout(plan);
      window.location.href = checkoutUrl;
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Could not start checkout. Please try again.');
      setCheckingOut(null);
    }
  }

  // An expired pass stays stored on the account, so check the date too —
  // otherwise it would still read as current and couldn't be bought again.
  const planActive = Boolean(user?.planExpiresAt && new Date(user.planExpiresAt).getTime() > Date.now());
  const currentTier = (planActive ? (user?.planTier ?? 'free') : 'free') as PlanTier;

  async function handleCancelPlan() {
    const confirmed = window.confirm(
      `Cancel your ${PLAN_DISPLAY[currentTier].name} plan?\n\nIt ends now, and the remaining time is not refunded.`,
    );
    if (!confirmed) return;
    setError(null);
    setCancelling(true);
    try {
      const res = await api.cancelPlan();
      setUser(res.user);
      router.replace('/agent/upgrade');
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Could not cancel the plan. Please try again.');
    } finally {
      setCancelling(false);
    }
  }

  return (
    <AgentLayout>
      <div className="mx-auto max-w-container-max space-y-stack-lg px-margin-mobile py-stack-lg md:px-gutter">
        <div>
          <h1 className="headline-lg-mobile md:headline-lg font-bold text-primary">Upgrade Your Plan</h1>
          <p className="body-md mt-1 text-on-surface-variant">
            More listings, priority placement, and reach — pick what fits.
          </p>
        </div>

        {reference && (
          <div
            role="status"
            className="rounded-lg border border-tertiary-container bg-tertiary-container/10 p-4"
          >
            <p className="body-md text-on-surface">
              {paymentState === 'checking' && 'Confirming your payment — this usually takes a few seconds.'}
              {paymentState === 'success' &&
                (planActive
                  ? `Payment successful. Your ${PLAN_DISPLAY[currentTier].name} plan is active.`
                  : 'Payment successful.')}
              {paymentState === 'failed' && 'That payment did not go through. You can try again below.'}
              {paymentState === 'slow' &&
                "We haven't received confirmation of your payment yet. If you were charged, don't pay again — check again in a moment."}
            </p>
            {paymentState === 'slow' && (
              <button type="button" className="label-md mt-2 underline" onClick={() => setCheckRun((n) => n + 1)}>
                Check again
              </button>
            )}
          </div>
        )}

        {user && (
          <p className="body-md text-on-surface-variant">
            Your current plan: <span className="font-semibold text-trust-blue-900">{PLAN_DISPLAY[currentTier].name}</span>
            {planActive && user.planExpiresAt && (
              <> — active until {new Date(user.planExpiresAt).toLocaleDateString()}</>
            )}
          </p>
        )}

        {planActive && currentTier !== 'free' && (
          <div className="flex flex-wrap items-center gap-3">
            <LoadingButton
              onClick={handleCancelPlan}
              loading={cancelling}
              loadingText="Cancelling…"
              variant="secondary"
            >
              Cancel plan
            </LoadingButton>
            <p className="label-sm text-on-surface-variant">
              Plans are one-time payments. You are never charged automatically.
            </p>
          </div>
        )}

        {error && <p className="body-md text-error">{error}</p>}

        <div className="grid grid-cols-1 gap-stack-md md:grid-cols-3">
          {(Object.keys(PLAN_DISPLAY) as PlanTier[]).map((tier) => {
            const plan = PLAN_DISPLAY[tier];
            const isCurrent = currentTier === tier;
            const isPremium = tier === 'premium';
            return (
              <div
                key={tier}
                className={
                  isPremium
                    ? 'flex flex-col gap-stack-md rounded-xl border-2 border-trust-blue-900 bg-surface-container-lowest p-stack-lg shadow-md'
                    : 'flex flex-col gap-stack-md rounded-xl border border-border-gray-200 bg-surface-container-lowest p-stack-lg shadow-sm'
                }
              >
                <div>
                  <h2 className="headline-md font-bold text-primary">{plan.name}</h2>
                  <p className="mt-1">
                    <span className="headline-lg font-bold text-trust-blue-900">{plan.price}</span>
                  </p>
                  <p className="label-sm text-on-surface-variant">{plan.period}</p>
                </div>

                <ul className="flex flex-1 flex-col gap-2">
                  {plan.features.map((feature) => (
                    <li key={feature} className="body-md flex items-start gap-2 text-on-surface-variant">
                      <span className="material-symbols-outlined mt-0.5 text-[18px] text-growth-emerald-500">
                        check_circle
                      </span>
                      {feature}
                    </li>
                  ))}
                </ul>

                {tier === 'free' ? (
                  <span className="label-md rounded border border-border-gray-200 px-4 py-2 text-center text-on-surface-variant">
                    {isCurrent ? 'Current Plan' : 'Default plan'}
                  </span>
                ) : isCurrent ? (
                  <span className="btn-tertiary pointer-events-none justify-center">Current Plan</span>
                ) : (
                  <LoadingButton
                    onClick={() => handleSubscribe(tier as 'basic' | 'premium')}
                    loading={checkingOut === tier}
                    loadingText="Redirecting…"
                    variant={isPremium ? 'primary' : 'secondary'}
                  >
                    Subscribe
                  </LoadingButton>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </AgentLayout>
  );
}
