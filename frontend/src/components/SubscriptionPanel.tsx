'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { api, type ClientError } from '@/lib/api-client';
import type { Plan } from '@/lib/types';

import { Alert, Card, buttonClass } from './ui';

interface CheckoutResult {
  checkout: {
    status: string;
    message?: string;
    transaction_id?: string;
    amount?: string;
    currency?: string;
    instructions?: string;
    redirect_url?: string | null;
  };
}

export function SubscriptionPanel({ plans, hasActive }: { plans: Plan[]; hasActive: boolean }) {
  const router = useRouter();
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [pending, setPending] = useState<string | null>(null);

  async function choose(plan: Plan) {
    setPending(plan.code);
    setError('');
    setNotice('');
    try {
      const result = await api.post<CheckoutResult>('/subscriptions', { plan: plan.code });
      if (result.checkout.redirect_url) {
        window.location.href = result.checkout.redirect_url;
        return;
      }
      setNotice(
        result.checkout.message ??
          `Payment of ${result.checkout.amount} ${result.checkout.currency} is pending. ` +
            'Your plan activates as soon as the payment provider confirms it.',
      );
      router.refresh();
    } catch (caught) {
      setError((caught as ClientError).message);
    } finally {
      setPending(null);
    }
  }

  return (
    <div className="space-y-4">
      {error ? <Alert>{error}</Alert> : null}
      {notice ? <Alert tone="info">{notice}</Alert> : null}

      <div className="grid gap-4 sm:grid-cols-3">
        {plans.map((plan) => (
          <Card key={plan.code} className="flex flex-col">
            <h3 className="font-semibold">{plan.name}</h3>
            <p className="code mt-1 text-lg">{plan.display_price}</p>
            <p className="mt-2 text-sm text-muted">{plan.summary}</p>
            <ul className="mt-3 space-y-1 text-sm text-muted">
              {plan.benefits.map((benefit) => (
                <li key={benefit}>{benefit}</li>
              ))}
            </ul>
            <button
              type="button"
              onClick={() => choose(plan)}
              disabled={hasActive || pending !== null}
              className={`${buttonClass} mt-5 w-full`}
            >
              {pending === plan.code
                ? 'Working…'
                : plan.requires_quote
                  ? 'Ask for a price'
                  : 'Choose plan'}
            </button>
          </Card>
        ))}
      </div>

      {hasActive ? (
        <p className="text-xs text-muted">
          You already have an active plan. It must run out or be cancelled before you can start
          another.
        </p>
      ) : null}
    </div>
  );
}
