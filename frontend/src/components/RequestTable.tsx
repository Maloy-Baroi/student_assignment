import Link from 'next/link';

import { daysUntil, formatDate } from '@/lib/format';
import type { RequestSummary } from '@/lib/types';

import { StatusBadge } from './ui';

export function RequestTable({
  requests,
  basePath = '/requests',
  showHelper = true,
}: {
  requests: RequestSummary[];
  basePath?: string;
  showHelper?: boolean;
}) {
  return (
    <div className="overflow-x-auto rounded-card border border-line bg-white">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-line text-xs uppercase tracking-[0.08em] text-muted">
          <tr>
            <th scope="col" className="px-4 py-3 font-medium">Reference</th>
            <th scope="col" className="px-4 py-3 font-medium">Title</th>
            <th scope="col" className="px-4 py-3 font-medium">Type</th>
            <th scope="col" className="px-4 py-3 font-medium">Deadline</th>
            <th scope="col" className="px-4 py-3 font-medium">Status</th>
            {showHelper ? <th scope="col" className="px-4 py-3 font-medium">Helper</th> : null}
          </tr>
        </thead>
        <tbody>
          {requests.map((item) => {
            const remaining = daysUntil(item.deadline);
            const urgent = remaining <= 3 && item.status !== 'COMPLETED';
            return (
              <tr key={item.id} className="border-b border-line last:border-0 hover:bg-[#FAFAF8]">
                <td className="px-4 py-3">
                  <Link href={`${basePath}/${item.id}`} className="code text-accent underline-offset-2 hover:underline">
                    {item.reference_number}
                  </Link>
                </td>
                <td className="max-w-xs truncate px-4 py-3">{item.title}</td>
                <td className="px-4 py-3 text-muted">
                  {item.request_type === 'PROJECT' ? 'Project' : 'Assignment'}
                </td>
                <td className="px-4 py-3">
                  <span className="code">{formatDate(item.deadline)}</span>
                  {urgent ? (
                    <span className="ml-2 text-xs text-warn">
                      {remaining <= 0 ? 'overdue' : `${remaining}d left`}
                    </span>
                  ) : null}
                </td>
                <td className="px-4 py-3">
                  <StatusBadge status={item.status} label={item.status_display} />
                </td>
                {showHelper ? (
                  <td className="px-4 py-3 text-muted">{item.helper_name ?? 'Not yet assigned'}</td>
                ) : null}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
