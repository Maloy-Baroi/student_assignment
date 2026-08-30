import Link from 'next/link';

import { Card, buttonClass } from '@/components/ui';
import { API_URL } from '@/lib/api-server';
import type { ApiEnvelope, Plan } from '@/lib/types';

async function getPlans(): Promise<Plan[]> {
  const response = await fetch(`${API_URL}/api/v1/plans/`, { cache: 'no-store' });
  const body = (await response.json()) as ApiEnvelope<Plan[]>;
  return body.data ?? [];
}

export default async function PricingPage() {
  const plans = await getPlans();

  return (
    <main className="mx-auto max-w-4xl px-6 py-16">
      <Link href="/" className="code text-muted underline-offset-2 hover:underline">
        ← Back
      </Link>
      <h1 className="mt-6 text-3xl font-semibold tracking-tight">Plans</h1>
      <p className="mt-2 max-w-xl text-sm text-muted">
        Every plan covers the same kind of help. They differ in how many pieces of work you can
        bring us and over what period.
      </p>

      <div className="mt-10 grid gap-4 sm:grid-cols-3">
        {plans.map((plan) => (
          <Card key={plan.code} className="flex flex-col">
            <h2 className="text-lg font-semibold">{plan.name}</h2>
            <p className="code mt-1 text-xl">{plan.display_price}</p>
            <p className="mt-3 text-sm text-muted">{plan.summary}</p>
            <ul className="mt-4 space-y-1.5 text-sm">
              {plan.benefits.map((benefit) => (
                <li key={benefit} className="flex gap-2">
                  <span aria-hidden className="text-muted">·</span>
                  <span>{benefit}</span>
                </li>
              ))}
            </ul>
            <Link href="/register" className={`${buttonClass} mt-6 w-full`}>
              {plan.requires_quote ? 'Ask for a price' : 'Get started'}
            </Link>
          </Card>
        ))}
      </div>

      <p className="mt-8 text-xs text-muted">
        A request must be submitted at least five days before its deadline. Allowances are
        checked on the server when you submit.
      </p>
    </main>
  );
}
