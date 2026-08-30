'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { api, type ClientError } from '@/lib/api-client';
import { formatDateTime, toDateTimeLocal } from '@/lib/format';
import type { Discussion, Role } from '@/lib/types';

import { Alert, Card, Field, buttonClass, inputClass, secondaryButtonClass } from './ui';

export function DiscussionPanel({
  requestId,
  discussions,
  canRequest,
  role,
}: {
  requestId: string;
  discussions: Discussion[];
  canRequest: boolean;
  role: Role;
}) {
  const router = useRouter();
  const [reason, setReason] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function request() {
    setBusy(true);
    setError('');
    try {
      await api.post('/discussions', { request: requestId, reason });
      setReason('');
      setShowForm(false);
      router.refresh();
    } catch (caught) {
      setError((caught as ClientError).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      {error ? <Alert>{error}</Alert> : null}

      {discussions.map((discussion) => (
        <Card key={discussion.id}>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="text-sm font-medium">{discussion.status_display}</p>
            <p className="code text-xs text-muted">{formatDateTime(discussion.created_at)}</p>
          </div>
          <p className="mt-2 whitespace-pre-line text-sm text-muted">{discussion.reason}</p>

          {discussion.status === 'SCHEDULED' ? (
            <div className="mt-4 space-y-1.5 border-t border-line pt-4 text-sm">
              <p>
                <span className="text-muted">Starts</span>{' '}
                <span className="code">{formatDateTime(discussion.scheduled_at)}</span>{' '}
                <span className="text-muted">({discussion.duration_minutes} min)</span>
              </p>
              <p>
                <span className="text-muted">Meeting ID</span>{' '}
                <span className="code">{discussion.zoom_meeting_id}</span>
              </p>
              <p>
                <span className="text-muted">Passcode</span>{' '}
                <span className="code">{discussion.zoom_password}</span>
              </p>
              <a
                href={discussion.zoom_join_url}
                target="_blank"
                rel="noreferrer noopener"
                className={`${buttonClass} mt-3`}
              >
                Join meeting
              </a>
            </div>
          ) : null}

          {role === 'HELPER' && discussion.status === 'REQUESTED' ? (
            <ScheduleForm discussionId={discussion.id} />
          ) : null}
        </Card>
      ))}

      {role === 'STUDENT' && canRequest && !discussions.some((d) => d.status === 'REQUESTED' || d.status === 'SCHEDULED') ? (
        showForm ? (
          <Card>
            <Field label="What would you like to talk through?">
              <textarea
                rows={3}
                className={inputClass}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
              />
            </Field>
            <div className="mt-3 flex gap-2">
              <button type="button" onClick={request} disabled={busy || !reason.trim()} className={buttonClass}>
                {busy ? 'Sending…' : 'Request discussion'}
              </button>
              <button type="button" onClick={() => setShowForm(false)} className={secondaryButtonClass}>
                Cancel
              </button>
            </div>
          </Card>
        ) : (
          <button type="button" onClick={() => setShowForm(true)} className={secondaryButtonClass}>
            Request a discussion
          </button>
        )
      ) : null}

      {!discussions.length && !canRequest && role === 'STUDENT' ? (
        <p className="text-sm text-muted">
          You can request a discussion once a helper has been assigned.
        </p>
      ) : null}
    </div>
  );
}

function ScheduleForm({ discussionId }: { discussionId: string }) {
  const router = useRouter();
  const [when, setWhen] = useState(toDateTimeLocal(new Date(Date.now() + 86_400_000)));
  const [duration, setDuration] = useState('30');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function schedule() {
    setBusy(true);
    setError('');
    try {
      await api.post(`/discussions/${discussionId}/schedule`, {
        scheduled_at: new Date(when).toISOString(),
        duration_minutes: Number(duration),
      });
      router.refresh();
    } catch (caught) {
      setError((caught as ClientError).message);
      setBusy(false);
    }
  }

  return (
    <div className="mt-4 space-y-3 border-t border-line pt-4">
      {error ? <Alert>{error}</Alert> : null}
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Start time">
          <input
            type="datetime-local"
            className={inputClass}
            value={when}
            onChange={(event) => setWhen(event.target.value)}
          />
        </Field>
        <Field label="Duration">
          <select className={inputClass} value={duration} onChange={(event) => setDuration(event.target.value)}>
            <option value="15">15 minutes</option>
            <option value="30">30 minutes</option>
            <option value="45">45 minutes</option>
            <option value="60">60 minutes</option>
          </select>
        </Field>
      </div>
      <button type="button" onClick={schedule} disabled={busy} className={buttonClass}>
        {busy ? 'Creating meeting…' : 'Schedule Zoom meeting'}
      </button>
      <p className="text-xs text-muted">
        The passcode is generated from the reference number and cannot be changed.
      </p>
    </div>
  );
}
