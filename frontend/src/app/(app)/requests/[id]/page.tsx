import Link from 'next/link';

import { DiscussionPanel } from '@/components/DiscussionPanel';
import { FileList } from '@/components/FileList';
import { Card, SectionHeading, StatusBadge } from '@/components/ui';
import { serverFetch } from '@/lib/api-server';
import { formatDate, formatDateTime } from '@/lib/format';
import type { Discussion, Paginated, RequestDetail } from '@/lib/types';

export default async function RequestDetailPage({ params }: { params: { id: string } }) {
  const [request, discussions] = await Promise.all([
    serverFetch<RequestDetail>(`/api/v1/requests/${params.id}/`),
    serverFetch<Paginated<Discussion>>('/api/v1/discussions/'),
  ]);

  const mine = discussions.results.filter((item) => item.request === request.id);

  return (
    <>
      <Link href="/requests" className="code mb-6 block text-muted underline-offset-2 hover:underline">
        ← All requests
      </Link>

      <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="code text-muted">{request.reference_number}</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">{request.title}</h1>
        </div>
        <StatusBadge status={request.status} label={request.status_display} />
      </div>

      <dl className="grid gap-4 sm:grid-cols-4">
        {[
          ['Type', request.request_type === 'PROJECT' ? 'Project / dissertation' : 'Assignment'],
          ['Deadline', formatDate(request.deadline)],
          ['Priority', request.priority.toLowerCase()],
          ['Helper', request.helper?.display_name ?? 'Not yet assigned'],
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
          <SectionHeading>What you asked for help with</SectionHeading>
          <p className="whitespace-pre-line text-sm leading-relaxed">{request.requirements}</p>
        </div>
      </section>

      <section className="mt-10">
        <SectionHeading>Files</SectionHeading>
        <FileList files={request.files} requestId={request.id} canUpload={request.status !== 'COMPLETED'} />
      </section>

      <section className="mt-10">
        <SectionHeading>Discussion</SectionHeading>
        <DiscussionPanel
          requestId={request.id}
          discussions={mine}
          canRequest={request.can_request_discussion}
          role="STUDENT"
        />
      </section>

      <p className="mt-10 text-xs text-muted">
        Submitted {formatDateTime(request.created_at)}
        {request.completed_at ? ` · completed ${formatDateTime(request.completed_at)}` : ''}
      </p>
    </>
  );
}
