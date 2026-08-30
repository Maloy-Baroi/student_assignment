'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { Alert, Field, buttonClass, inputClass } from '@/components/ui';
import { authCall, type ClientError } from '@/lib/api-client';
import type { User } from '@/lib/types';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    setError('');
    try {
      const data = await authCall<{ user: User }>('/api/auth/login', { email, password });
      router.push(data.user.role === 'HELPER' ? '/helper/dashboard' : '/dashboard');
      router.refresh();
    } catch (caught) {
      setError((caught as ClientError).message);
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center px-6 py-16">
      <Link href="/" className="code mb-8 text-muted underline-offset-2 hover:underline">
        ← Back
      </Link>
      <h1 className="text-2xl font-semibold tracking-tight">Sign in</h1>
      <p className="mt-1 text-sm text-muted">Use the email you registered with.</p>

      <div className="mt-8 space-y-4">
        {error ? <Alert>{error}</Alert> : null}
        <Field label="Email">
          <input
            type="email"
            autoComplete="email"
            className={inputClass}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            onKeyDown={(event) => event.key === 'Enter' && submit()}
          />
        </Field>
        <Field label="Password">
          <input
            type="password"
            autoComplete="current-password"
            className={inputClass}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            onKeyDown={(event) => event.key === 'Enter' && submit()}
          />
        </Field>
        <button type="button" onClick={submit} disabled={busy} className={`${buttonClass} w-full`}>
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
      </div>

      <p className="mt-6 text-sm text-muted">
        No account?{' '}
        <Link href="/register" className="text-accent underline underline-offset-2">
          Create one
        </Link>
      </p>
    </main>
  );
}
