import Link from 'next/link';

import { RequestTable } from '@/components/RequestTable';
import { EmptyState, PageHeading, buttonClass } from '@/components/ui';
import { serverFetch } from '@/lib/api-server';
import type { Paginated, RequestSummary } from '@/lib/types';

export default async function RequestsPage({
  searchParams,
}: {
  searchParams: { status?: string; page?: string };
}) {
  const query = new URLSearchParams();
  if (searchParams.status) query.set('status', searchParams.status);
  if (searchParams.page) query.set('page', searchParams.page);

  const page = await serverFetch<Paginated<RequestSummary>>(
    `/api/v1/requests/?${query.toString()}`,
  );

  const filters = [
    { value: '', label: 'All' },
    { value: 'open', label: 'Open' },
    { value: 'COMPLETED', label: 'Completed' },
  ];

  return (
    <>
      <PageHeading title="Requests" description={`${page.count} in total.`} />

      <div className="mb-5 flex flex-wrap items-center gap-4">
        <nav className="flex gap-3 text-sm">
          {filters.map((filter) => {
            const active = (searchParams.status ?? '') === filter.value;
            return (
              <Link
                key={filter.label}
                href={filter.value ? `/requests?status=${filter.value}` : '/requests'}
                className={active ? 'font-medium text-ink' : 'text-muted hover:text-ink'}
              >
                {filter.label}
              </Link>
            );
          })}
        </nav>
        <Link href="/requests/new" className={`${buttonClass} ml-auto`}>
          New request
        </Link>
      </div>

      {page.results.length ? (
        <RequestTable requests={page.results} />
      ) : (
        <EmptyState
          title="No requests here"
          hint="Once you submit a request it will show up in this list with its reference number."
          href="/requests/new"
          cta="Submit a request"
        />
      )}

      {page.total_pages > 1 ? (
        <div className="mt-5 flex items-center justify-between text-sm text-muted">
          <span className="code">
            Page {page.page} of {page.total_pages}
          </span>
          <div className="flex gap-4">
            {page.page > 1 ? (
              <Link href={`/requests?page=${page.page - 1}`} className="hover:text-ink">
                Previous
              </Link>
            ) : null}
            {page.page < page.total_pages ? (
              <Link href={`/requests?page=${page.page + 1}`} className="hover:text-ink">
                Next
              </Link>
            ) : null}
          </div>
        </div>
      ) : null}
    </>
  );
}
