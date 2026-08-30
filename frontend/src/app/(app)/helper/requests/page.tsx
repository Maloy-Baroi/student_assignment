import { RequestTable } from '@/components/RequestTable';
import { EmptyState, PageHeading } from '@/components/ui';
import { serverFetch } from '@/lib/api-server';
import type { Paginated, RequestSummary } from '@/lib/types';

export default async function HelperRequestsPage({
  searchParams,
}: {
  searchParams: { page?: string };
}) {
  const query = searchParams.page ? `?page=${searchParams.page}` : '';
  const page = await serverFetch<Paginated<RequestSummary>>(`/api/v1/requests/${query}`);

  return (
    <>
      <PageHeading title="Assigned work" description={`${page.count} request(s) assigned to you.`} />
      {page.results.length ? (
        <RequestTable requests={page.results} basePath="/helper/requests" showHelper={false} />
      ) : (
        <EmptyState
          title="Nothing assigned yet"
          hint="An administrator assigns requests to you. They will appear here."
        />
      )}
    </>
  );
}
