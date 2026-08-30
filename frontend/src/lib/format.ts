import type { RequestStatus } from './types';

export function formatDate(value: string | null): string {
  if (!value) return '—';
  return new Date(value).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function formatDateTime(value: string | null): string {
  if (!value) return '—';
  return new Date(value).toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function daysUntil(value: string): number {
  const diff = new Date(value).getTime() - Date.now();
  return Math.ceil(diff / 86_400_000);
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/** The date input needs YYYY-MM-DDTHH:mm in local time. */
export function toDateTimeLocal(value: string | Date): string {
  const date = typeof value === 'string' ? new Date(value) : value;
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

const STATUS_TONE: Record<RequestStatus, 'neutral' | 'active' | 'attention' | 'done'> = {
  SUBMITTED: 'neutral',
  UNDER_REVIEW: 'neutral',
  ASSIGNED: 'active',
  IN_PROGRESS: 'active',
  DISCUSSION_REQUESTED: 'attention',
  DISCUSSION_SCHEDULED: 'attention',
  READY_FOR_REVIEW: 'attention',
  COMPLETED: 'done',
  CANCELLED: 'neutral',
};

export function statusTone(status: RequestStatus) {
  return STATUS_TONE[status] ?? 'neutral';
}
