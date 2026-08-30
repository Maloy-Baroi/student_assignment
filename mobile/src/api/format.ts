import type { RequestStatus } from './types';

import { colors } from '../theme';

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
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function daysUntil(value: string): number {
  return Math.ceil((new Date(value).getTime() - Date.now()) / 86_400_000);
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

const TONES: Record<RequestStatus, { bg: string; fg: string }> = {
  SUBMITTED: { bg: colors.neutralSoft, fg: colors.muted },
  UNDER_REVIEW: { bg: colors.neutralSoft, fg: colors.muted },
  ASSIGNED: { bg: colors.accentSoft, fg: colors.accent },
  IN_PROGRESS: { bg: colors.accentSoft, fg: colors.accent },
  DISCUSSION_REQUESTED: { bg: colors.warnSoft, fg: colors.warn },
  DISCUSSION_SCHEDULED: { bg: colors.warnSoft, fg: colors.warn },
  READY_FOR_REVIEW: { bg: colors.warnSoft, fg: colors.warn },
  COMPLETED: { bg: colors.doneSoft, fg: colors.done },
  CANCELLED: { bg: colors.neutralSoft, fg: colors.muted },
};

export function statusTone(status: RequestStatus) {
  return TONES[status] ?? TONES.SUBMITTED;
}
