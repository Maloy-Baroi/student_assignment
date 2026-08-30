import { RequestTable } from '@/components/RequestTable';
import { EmptyState, PageHeading, SectionHeading, Stat } from '@/components/ui';
import { serverFetch } from '@/lib/api-server';
import type { HelperDashboard } from '@/lib/types';

export default async function HelperDashboardPage() {
  const data = await serverFetch<HelperDashboard>('/api/v1/dashboard/helper/');

  return (
    <>
      <PageHeading title="Dashboard" description="What is assigned to you and what needs a move." />

      <div className="grid gap-4 sm:grid-cols-2">
        <Stat label="Open requests" value={data.assigned_count} />
        <Stat
          label="Waiting on you"
          value={data.requires_action.length}
          hint="Newly assigned, discussion requested, or ready for review"
        />
      </div>

      <section className="mt-10">
        <SectionHeading>Needs action</SectionHeading>
        {data.requires_action.length ? (
          <RequestTable requests={data.requires_action} basePath="/helper/requests" showHelper={false} />
        ) : (
          <EmptyState title="Nothing waiting" hint="Requests needing a status change or a scheduled call show up here." />
        )}
      </section>

      <section className="mt-10">
        <SectionHeading>Upcoming deadlines</SectionHeading>
        {data.upcoming_deadlines.length ? (
          <RequestTable requests={data.upcoming_deadlines} basePath="/helper/requests" showHelper={false} />
        ) : (
          <EmptyState title="No deadlines" hint="Work assigned to you appears here, soonest first." />
        )}
      </section>
    </>
  );
}
