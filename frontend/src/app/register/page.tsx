'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { Alert, Field, buttonClass, inputClass } from '@/components/ui';
import { authCall, type ClientError } from '@/lib/api-client';
import type { User } from '@/lib/types';

export default function RegisterPage() {
  const router = useRouter();
  const [form, setForm] = useState({
    email: '',
    password: '',
    password_confirm: '',
    full_name: '',
    phone_number: '',
  });
  const [message, setMessage] = useState('');
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [busy, setBusy] = useState(false);

  const set = (key: keyof typeof form) => (event: React.ChangeEvent<HTMLInputElement>) =>
    setForm((current) => ({ ...current, [key]: event.target.value }));

  async function submit() {
    setBusy(true);
    setMessage('');
    setErrors({});
    try {
      await authCall<{ user: User }>('/api/auth/register', form);
      router.push('/dashboard');
      router.refresh();
    } catch (caught) {
      const failure = caught as ClientError;
      setMessage(failure.message);
      setErrors(failure.errors);
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-sm px-6 py-16">
      <Link href="/" className="code mb-8 block text-muted underline-offset-2 hover:underline">
        ← Back
      </Link>
      <h1 className="text-2xl font-semibold tracking-tight">Create an account</h1>
      <p className="mt-1 text-sm text-muted">Students register here. Helpers are set up by an administrator.</p>

      <div className="mt-8 space-y-4">
        {message ? <Alert>{message}</Alert> : null}
        <Field label="Email" error={errors.email}>
          <input type="email" autoComplete="email" className={inputClass} value={form.email} onChange={set('email')} />
        </Field>
        <Field label="Full name" hint="Optional" error={errors.full_name}>
          <input type="text" autoComplete="name" className={inputClass} value={form.full_name} onChange={set('full_name')} />
        </Field>
        <Field label="Phone number" hint="Optional" error={errors.phone_number}>
          <input type="tel" autoComplete="tel" className={inputClass} value={form.phone_number} onChange={set('phone_number')} />
        </Field>
        <Field label="Password" hint="At least 10 characters" error={errors.password}>
          <input type="password" autoComplete="new-password" className={inputClass} value={form.password} onChange={set('password')} />
        </Field>
        <Field label="Confirm password" error={errors.password_confirm}>
          <input
            type="password"
            autoComplete="new-password"
            className={inputClass}
            value={form.password_confirm}
            onChange={set('password_confirm')}
            onKeyDown={(event) => event.key === 'Enter' && submit()}
          />
        </Field>
        <button type="button" onClick={submit} disabled={busy} className={`${buttonClass} w-full`}>
          {busy ? 'Creating…' : 'Create account'}
        </button>
      </div>

      <p className="mt-6 text-sm text-muted">
        Already registered?{' '}
        <Link href="/login" className="text-accent underline underline-offset-2">
          Sign in
        </Link>
      </p>
    </main>
  );
}
