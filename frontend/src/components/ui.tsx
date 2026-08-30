import Link from 'next/link';
import type { ReactNode } from 'react';

import { statusTone } from '@/lib/format';
import type { RequestStatus } from '@/lib/types';

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`rounded-card border border-line bg-white p-5 ${className}`}>{children}</div>
  );
}

export function SectionHeading({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-3 flex items-baseline justify-between gap-4">
      <h2 className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">{children}</h2>
      {action}
    </div>
  );
}

export function PageHeading({ title, description }: { title: string; description?: string }) {
  return (
    <header className="mb-8">
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      {description ? <p className="mt-1 text-sm text-muted">{description}</p> : null}
    </header>
  );
}

const TONE_CLASS = {
  neutral: 'bg-[#F2F2EF] text-muted',
  active: 'bg-accent-soft text-accent',
  attention: 'bg-warn-soft text-warn',
  done: 'bg-[#E9F1EA] text-[#2F5D3A]',
} as const;

export function StatusBadge({ status, label }: { status: RequestStatus; label: string }) {
  return (
    <span
      className={`inline-block whitespace-nowrap rounded px-2 py-0.5 text-xs font-medium ${TONE_CLASS[statusTone(status)]}`}
    >
      {label}
    </span>
  );
}

export function Alert({
  tone = 'error',
  children,
}: {
  tone?: 'error' | 'info' | 'warn';
  children: ReactNode;
}) {
  const classes = {
    error: 'border-danger/30 bg-[#FCF1F1] text-danger',
    info: 'border-line bg-[#F6F7F8] text-muted',
    warn: 'border-warn/30 bg-warn-soft text-warn',
  }[tone];
  return (
    <div role={tone === 'error' ? 'alert' : undefined} className={`rounded-card border px-4 py-3 text-sm ${classes}`}>
      {children}
    </div>
  );
}

export function EmptyState({ title, hint, href, cta }: {
  title: string;
  hint: string;
  href?: string;
  cta?: string;
}) {
  return (
    <div className="rounded-card border border-dashed border-line px-5 py-10 text-center">
      <p className="text-sm font-medium">{title}</p>
      <p className="mx-auto mt-1 max-w-sm text-sm text-muted">{hint}</p>
      {href && cta ? (
        <Link
          href={href}
          className="mt-4 inline-block rounded border border-ink bg-ink px-4 py-2 text-sm font-medium text-paper hover:bg-black"
        >
          {cta}
        </Link>
      ) : null}
    </div>
  );
}

export function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) {
  return (
    <Card>
      <p className="text-xs font-medium uppercase tracking-[0.12em] text-muted">{label}</p>
      <p className="code mt-2 text-2xl font-semibold text-ink">{value}</p>
      {hint ? <p className="mt-1 text-xs text-muted">{hint}</p> : null}
    </Card>
  );
}

export function Field({
  label,
  hint,
  error,
  children,
}: {
  label: string;
  hint?: string;
  error?: string[];
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium">{label}</span>
      {hint ? <span className="mb-1 block text-xs text-muted">{hint}</span> : null}
      {children}
      {error?.length ? <span className="mt-1 block text-xs text-danger">{error.join(' ')}</span> : null}
    </label>
  );
}

export const inputClass =
  'w-full rounded border border-line bg-white px-3 py-2 text-sm placeholder:text-muted/60 focus:border-accent';

export const buttonClass =
  'inline-flex items-center justify-center rounded border border-ink bg-ink px-4 py-2 text-sm font-medium text-paper transition-colors hover:bg-black disabled:cursor-not-allowed disabled:opacity-50';

export const secondaryButtonClass =
  'inline-flex items-center justify-center rounded border border-line bg-white px-4 py-2 text-sm font-medium text-ink transition-colors hover:border-ink disabled:opacity-50';
