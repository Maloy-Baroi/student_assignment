'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { api, type ClientError } from '@/lib/api-client';
import { formatDate, formatFileSize } from '@/lib/format';
import type { FileCategory, RequestFile } from '@/lib/types';

import { Alert, secondaryButtonClass } from './ui';

const CATEGORY_LABEL: Record<FileCategory, string> = {
  STUDENT_MATERIAL: 'From you',
  HELPER_MATERIAL: 'From your helper',
  FINAL_MATERIAL: 'Final material',
};

export function FileList({
  files,
  requestId,
  canUpload,
  uploadCategory,
}: {
  files: RequestFile[];
  requestId: string;
  canUpload: boolean;
  uploadCategory?: FileCategory;
}) {
  const router = useRouter();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function upload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    setBusy(true);
    setError('');
    const body = new FormData();
    body.append('file', file);
    if (uploadCategory) body.append('category', uploadCategory);

    try {
      await api.upload(`/requests/${requestId}/files`, body);
      router.refresh();
    } catch (caught) {
      setError((caught as ClientError).message);
    } finally {
      setBusy(false);
      event.target.value = '';
    }
  }

  return (
    <div className="space-y-3">
      {error ? <Alert>{error}</Alert> : null}

      {files.length ? (
        <ul className="divide-y divide-line rounded-card border border-line bg-white">
          {files.map((file) => (
            <li key={file.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 text-sm">
              <span className="min-w-0 flex-1 truncate">{file.original_filename}</span>
              <span className="text-xs text-muted">{CATEGORY_LABEL[file.category]}</span>
              <span className="code text-xs text-muted">{formatFileSize(file.file_size)}</span>
              <span className="code hidden text-xs text-muted sm:inline">{formatDate(file.created_at)}</span>
              <a
                href={`/api/proxy${file.download_url.replace('/api/v1', '')}`}
                className="text-accent underline underline-offset-2"
              >
                Download
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-card border border-dashed border-line px-4 py-6 text-center text-sm text-muted">
          No files yet.
        </p>
      )}

      {canUpload ? (
        <label className={`${secondaryButtonClass} cursor-pointer`}>
          {busy ? 'Uploading…' : 'Add a file'}
          <input type="file" className="sr-only" onChange={upload} disabled={busy} />
        </label>
      ) : null}
    </div>
  );
}
