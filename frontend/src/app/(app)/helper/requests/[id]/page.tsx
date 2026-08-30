import Link from 'next/link';

import { DiscussionPanel } from '@/components/DiscussionPanel';
import { FileList } from '@/components/FileList';
import { HelperStatusControl } from '@/components/HelperStatusControl';
import { Card, SectionHeading, StatusBadge } from '@/components/ui';
import { serverFetch } from '@/lib/api-server';
import { formatDate } from '@/lib/format';
import type { Discussion, Paginated, RequestDetail } from '@/lib/types';

export default async function HelperRequestDetailPage({ params }: { params: { id: string } }) {
  const [request, discussions] = await Promise.all([
    serverFetch<RequestDetail>(`/api/v1/requests/${params.id}/`),
    serverFetch<Paginated<Discussion>>('/api/v1/discussions/'),
  ]);

  const mine = discussions.results.filter((item) => item.request === request.id);

  return (
    <>
      <Link href="/helper/requests" className="code mb-6 block text-muted underline-offset-2 hover:underline">
        ← Assigned work
      </Link>

      <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="code text-muted">{request.reference_number}</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">{request.title}</h1>
          <p className="mt-1 text-sm text-muted">{request.student.display_name}</p>
        </div>
        <StatusBadge status={request.status} label={request.status_display} />
      </div>

      <dl className="grid gap-4 sm:grid-cols-3">
        {[
          ['Type', request.request_type === 'PROJECT' ? 'Project / dissertation' : 'Assignment'],
          ['Deadline', formatDate(request.deadline)],
          ['Priority', request.priority.toLowerCase()],
        ].map(([label, value]) => (
          <Card key={label}>
            <dt className="text-xs font-medium uppercase tracking-[0.12em] text-muted">{label}</dt>
            <dd className="mt-1.5 text-sm">{value}</dd>
          </Card>
        ))}
      </dl>

      <section className="mt-10 space-y-6">
        <div>
          <SectionHeading>The work</SectionHeading>
          <p className="whitespace-pre-line text-sm leading-relaxed">{request.description}</p>
        </div>
        <div>
          <SectionHeading>What the student asked for</SectionHeading>
          <p className="whitespace-pre-line text-sm leading-relaxed">{request.requirements}</p>
        </div>
      </section>

      <section className="mt-10">
        <SectionHeading>Status</SectionHeading>
        <HelperStatusControl requestId={request.id} current={request.status} />
      </section>

      <section className="mt-10">
        <SectionHeading>Files</SectionHeading>
        <FileList
          files={request.files}
          requestId={request.id}
          canUpload={request.status !== 'COMPLETED'}
          uploadCategory="HELPER_MATERIAL"
        />
      </section>

      <section className="mt-10">
        <SectionHeading>Discussion</SectionHeading>
        <DiscussionPanel requestId={request.id} discussions={mine} canRequest={false} role="HELPER" />
      </section>
    </>
  );
}
