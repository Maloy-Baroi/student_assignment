'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { api, type ClientError } from '@/lib/api-client';
import { formatDate, toDateTimeLocal } from '@/lib/format';
import type { RequestDetail, RequestType } from '@/lib/types';

import { Alert, Card, Field, buttonClass, inputClass } from './ui';

interface Props {
  earliestDeadline: string;
  integrityNotice: string;
  assignmentsRemaining: number;
  projectsRemaining: number;
}

export function NewRequestForm({
  earliestDeadline,
  integrityNotice,
  assignmentsRemaining,
  projectsRemaining,
}: Props) {
  const router = useRouter();
  const minimum = toDateTimeLocal(earliestDeadline);

  const [form, setForm] = useState({
    request_type: (assignmentsRemaining > 0 ? 'ASSIGNMENT' : 'PROJECT') as RequestType,
    title: '',
    description: '',
    requirements: '',
    deadline: '',
    priority: 'NORMAL',
  });
  const [acknowledged, setAcknowledged] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  const [message, setMessage] = useState('');
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [busy, setBusy] = useState(false);

  const set =
    (key: keyof typeof form) =>
    (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
      setForm((current) => ({ ...current, [key]: event.target.value }));

  async function submit() {
    setBusy(true);
    setMessage('');
    setErrors({});
    try {
      const created = await api.post<RequestDetail>('/requests', {
        ...form,
        deadline: new Date(form.deadline).toISOString(),
        integrity_acknowledged: acknowledged,
      });

      for (const file of files) {
        const body = new FormData();
        body.append('file', file);
        await api.upload(`/requests/${created.id}/files`, body).catch(() => undefined);
      }

      router.push(`/requests/${created.id}`);
      router.refresh();
    } catch (caught) {
      const failure = caught as ClientError;
      setMessage(failure.message);
      setErrors(failure.errors);
      setBusy(false);
    }
  }

  return (
    <div className="max-w-2xl space-y-5">
      {message ? <Alert>{message}</Alert> : null}

      <Field label="What kind of work is this?" error={errors.request_type}>
        <select className={inputClass} value={form.request_type} onChange={set('request_type')}>
          <option value="ASSIGNMENT" disabled={assignmentsRemaining === 0}>
            Assignment ({assignmentsRemaining} left)
          </option>
          <option value="PROJECT" disabled={projectsRemaining === 0}>
            Project or dissertation ({projectsRemaining} left)
          </option>
        </select>
      </Field>

      <Field label="Title" error={errors.title}>
        <input
          type="text"
          className={inputClass}
          placeholder="Regression diagnostics for my statistics module"
          value={form.title}
          onChange={set('title')}
        />
      </Field>

      <Field label="What is the work?" hint="Module, topic, and what has been set." error={errors.description}>
        <textarea rows={4} className={inputClass} value={form.description} onChange={set('description')} />
      </Field>

      <Field
        label="What do you want help with?"
        hint="The clearer you are about where you are stuck, the more useful the session will be."
        error={errors.requirements}
      >
        <textarea rows={4} className={inputClass} value={form.requirements} onChange={set('requirements')} />
      </Field>

      <Field
        label="Deadline"
        hint={`Must be on or after ${formatDate(earliestDeadline)} — at least five days from now.`}
        error={errors.deadline}
      >
        <input
          type="datetime-local"
          className={inputClass}
          min={minimum}
          value={form.deadline}
          onChange={set('deadline')}
        />
      </Field>

      <Field label="Priority" error={errors.priority}>
        <select className={inputClass} value={form.priority} onChange={set('priority')}>
          <option value="LOW">Low</option>
          <option value="NORMAL">Normal</option>
          <option value="HIGH">High</option>
        </select>
      </Field>

      <Field label="Supporting files" hint="Briefs, marking criteria, your draft. PDF, Office files, images or ZIP.">
        <input
          type="file"
          multiple
          className="block w-full text-sm text-muted file:mr-3 file:rounded file:border file:border-line file:bg-white file:px-3 file:py-1.5 file:text-sm"
          onChange={(event) => setFiles(Array.from(event.target.files ?? []))}
        />
      </Field>

      <Card className="bg-[#FAFAF8]">
        <label className="flex gap-3 text-sm">
          <input
            type="checkbox"
            className="mt-0.5 h-4 w-4 shrink-0"
            checked={acknowledged}
            onChange={(event) => setAcknowledged(event.target.checked)}
          />
          <span className="leading-relaxed text-muted">{integrityNotice}</span>
        </label>
        {errors.integrity_acknowledged?.length ? (
          <p className="mt-2 text-xs text-danger">{errors.integrity_acknowledged.join(' ')}</p>
        ) : null}
      </Card>

      <button type="button" onClick={submit} disabled={busy || !acknowledged} className={buttonClass}>
        {busy ? 'Submitting…' : 'Submit request'}
      </button>
    </div>
  );
}
