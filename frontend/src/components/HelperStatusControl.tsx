'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { api, type ClientError } from '@/lib/api-client';
import type { RequestStatus } from '@/lib/types';

import { Alert, secondaryButtonClass } from './ui';

/** Mirrors the server-side transition graph. The server is still authoritative. */
const NEXT_STATUS: Partial<Record<RequestStatus, { value: RequestStatus; label: string }[]>> = {
  ASSIGNED: [{ value: 'IN_PROGRESS', label: 'Start work' }],
  IN_PROGRESS: [{ value: 'READY_FOR_REVIEW', label: 'Hand back for review' }],
  DISCUSSION_REQUESTED: [
    { value: 'IN_PROGRESS', label: 'Back to in progress' },
    { value: 'READY_FOR_REVIEW', label: 'Hand back for review' },
  ],
  DISCUSSION_SCHEDULED: [
    { value: 'IN_PROGRESS', label: 'Back to in progress' },
    { value: 'READY_FOR_REVIEW', label: 'Hand back for review' },
  ],
  READY_FOR_REVIEW: [
    { value: 'IN_PROGRESS', label: 'Reopen' },
    { value: 'COMPLETED', label: 'Mark completed' },
  ],
};

export function HelperStatusControl({
  requestId,
  current,
}: {
  requestId: string;
  current: RequestStatus;
}) {
  const router = useRouter();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<string | null>(null);

  const options = NEXT_STATUS[current] ?? [];

  async function move(status: RequestStatus) {
    setBusy(status);
    setError('');
    try {
      await api.post(`/requests/${requestId}/status`, { status });
      router.refresh();
    } catch (caught) {
      setError((caught as ClientError).message);
    } finally {
      setBusy(null);
    }
  }

  if (!options.length) {
    return <p className="text-sm text-muted">No status change is available from here.</p>;
  }

  return (
    <div className="space-y-3">
      {error ? <Alert>{error}</Alert> : null}
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            onClick={() => move(option.value)}
            disabled={busy !== null}
            className={secondaryButtonClass}
          >
            {busy === option.value ? 'Updating…' : option.label}
          </button>
        ))}
      </div>
    </div>
  );
}
