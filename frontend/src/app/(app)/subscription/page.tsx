import { SubscriptionPanel } from '@/components/SubscriptionPanel';
import { Card, PageHeading, SectionHeading } from '@/components/ui';
import { API_URL, serverFetch } from '@/lib/api-server';
import { formatDate } from '@/lib/format';
import type { ApiEnvelope, Plan, Subscription } from '@/lib/types';

async function getPlans(): Promise<Plan[]> {
  const response = await fetch(`${API_URL}/api/v1/plans/`, { cache: 'no-store' });
  const body = (await response.json()) as ApiEnvelope<Plan[]>;
  return body.data ?? [];
}

export default async function SubscriptionPage() {
  const [plans, current] = await Promise.all([
    getPlans(),
    serverFetch<{ subscription: Subscription | null }>('/api/v1/subscriptions/current/'),
  ]);

  const subscription = current.subscription;

  return (
    <>
      <PageHeading title="Subscription" description="Your plan and how much of it is left." />

      {subscription ? (
        <section className="mb-10">
          <SectionHeading>Active plan</SectionHeading>
          <Card>
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <h2 className="text-lg font-semibold">{subscription.plan_name}</h2>
              <span className="code text-sm text-muted">
                {subscription.start_date ? formatDate(subscription.start_date) : '—'} →{' '}
                {subscription.end_date ? formatDate(subscription.end_date) : '—'}
              </span>
            </div>
            <dl className="mt-5 grid gap-4 sm:grid-cols-2">
              <div>
                <dt className="text-xs uppercase tracking-[0.12em] text-muted">Assignments</dt>
                <dd className="code mt-1 text-lg">
                  {subscription.assignments_remaining} of {subscription.assignment_limit} left
                </dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-[0.12em] text-muted">Projects</dt>
                <dd className="code mt-1 text-lg">
                  {subscription.projects_remaining} of {subscription.project_limit} left
                </dd>
              </div>
            </dl>
          </Card>
        </section>
      ) : null}

      <SectionHeading>{subscription ? 'Other plans' : 'Choose a plan'}</SectionHeading>
      <SubscriptionPanel plans={plans} hasActive={Boolean(subscription)} />
    </>
  );
}
