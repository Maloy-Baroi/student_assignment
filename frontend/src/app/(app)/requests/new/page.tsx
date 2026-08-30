import { redirect } from 'next/navigation';

import { NewRequestForm } from '@/components/NewRequestForm';
import { Alert, PageHeading } from '@/components/ui';
import { serverFetch } from '@/lib/api-server';
import type { StudentDashboard } from '@/lib/types';

export default async function NewRequestPage() {
  const data = await serverFetch<StudentDashboard>('/api/v1/dashboard/student/');

  if (!data.subscription) {
    redirect('/subscription');
  }

  const noneLeft = data.assignments_remaining === 0 && data.projects_remaining === 0;

  return (
    <>
      <PageHeading
        title="New request"
        description="Tell us what you are stuck on. Be specific about the part you want to understand."
      />
      {noneLeft ? (
        <Alert tone="warn">
          Your plan has no allowance left. Renew or change your plan to submit another request.
        </Alert>
      ) : (
        <NewRequestForm
          earliestDeadline={data.earliest_deadline}
          integrityNotice={data.integrity_notice}
          assignmentsRemaining={data.assignments_remaining}
          projectsRemaining={data.projects_remaining}
        />
      )}
    </>
  );
}
