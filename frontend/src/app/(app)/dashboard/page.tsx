import Link from 'next/link';

import { RequestTable } from '@/components/RequestTable';
import { Alert, Card, EmptyState, PageHeading, SectionHeading, Stat, buttonClass } from '@/components/ui';
import { serverFetch } from '@/lib/api-server';
import { formatDate } from '@/lib/format';
import type { StudentDashboard } from '@/lib/types';

export default async function DashboardPage() {
  const data = await serverFetch<StudentDashboard>('/api/v1/dashboard/student/');
  const { subscription } = data;

  return (
    <>
      <PageHeading
        title="Dashboard"
        description="Your plan, what you have left, and what is in flight."
      />

      {subscription ? (
        <section className="grid gap-4 sm:grid-cols-3">
          <Stat
            label="Plan"
            value={subscription.plan_name}
            hint={subscription.end_date ? `Runs to ${formatDate(subscription.end_date)}` : undefined}
          />
          <Stat
            label="Assignments left"
            value={`${data.assignments_remaining} / ${subscription.assignment_limit}`}
          />
          <Stat
            label="Projects left"
            value={`${data.projects_remaining} / ${subscription.project_limit}`}
          />
        </section>
      ) : (
        <Alert tone="warn">
          You do not have an active subscription yet.{' '}
          <Link href="/subscription" className="underline underline-offset-2">
            Choose a plan
          </Link>{' '}
          to start submitting requests.
        </Alert>
      )}

      <section className="mt-10">
        <SectionHeading
          action={
            subscription ? (
              <Link href="/requests/new" className={buttonClass}>
                New request
              </Link>
            ) : null
          }
        >
          Upcoming deadlines
        </SectionHeading>
        {data.upcoming_deadlines.length ? (
          <RequestTable requests={data.upcoming_deadlines} />
        ) : (
          <EmptyState
            title="Nothing due"
            hint="Requests you have open will appear here, soonest deadline first."
            href={subscription ? '/requests/new' : '/subscription'}
            cta={subscription ? 'Submit a request' : 'Choose a plan'}
          />
        )}
      </section>

      {data.recent_requests.length ? (
        <section className="mt-10">
          <SectionHeading
            action={
              <Link href="/requests" className="text-sm text-accent underline underline-offset-2">
                All requests
              </Link>
            }
          >
            Recent
          </SectionHeading>
          <RequestTable requests={data.recent_requests} />
        </section>
      ) : null}

      <Card className="mt-10 bg-[#FAFAF8]">
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">
          Academic integrity
        </p>
        <p className="mt-2 text-sm leading-relaxed text-muted">{data.integrity_notice}</p>
      </Card>
    </>
  );
}
