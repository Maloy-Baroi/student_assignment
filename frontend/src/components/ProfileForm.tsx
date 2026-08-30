'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { api, type ClientError } from '@/lib/api-client';
import { formatDate } from '@/lib/format';
import type { User } from '@/lib/types';

import { Alert, Card, Field, buttonClass, inputClass, secondaryButtonClass } from './ui';

export function ProfileForm({ user }: { user: User }) {
  const router = useRouter();
  const [details, setDetails] = useState({
    full_name: user.full_name,
    phone_number: user.phone_number,
  });
  const [passwords, setPasswords] = useState({
    current_password: '',
    new_password: '',
    new_password_confirm: '',
  });
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [errors, setErrors] = useState<Record<string, string[]>>({});

  async function saveDetails() {
    setNotice('');
    setError('');
    try {
      await api.patch('/profile', details);
      setNotice('Profile updated.');
      router.refresh();
    } catch (caught) {
      setError((caught as ClientError).message);
    }
  }

  async function changePassword() {
    setNotice('');
    setError('');
    setErrors({});
    try {
      await api.post('/auth/password', passwords);
      setPasswords({ current_password: '', new_password: '', new_password_confirm: '' });
      setNotice('Password changed. Sign in again on your other devices.');
    } catch (caught) {
      const failure = caught as ClientError;
      setError(failure.message);
      setErrors(failure.errors);
    }
  }

  return (
    <div className="max-w-lg space-y-6">
      {notice ? <Alert tone="info">{notice}</Alert> : null}
      {error ? <Alert>{error}</Alert> : null}

      <Card className="space-y-4">
        <div>
          <p className="text-xs uppercase tracking-[0.12em] text-muted">Email</p>
          <p className="code mt-1 text-sm">{user.email}</p>
          <p className="mt-1 text-xs text-muted">
            {user.role === 'HELPER' ? 'Helper' : 'Student'} since {formatDate(user.date_joined)}
          </p>
        </div>

        <Field label="Full name">
          <input
            type="text"
            className={inputClass}
            value={details.full_name}
            onChange={(event) => setDetails({ ...details, full_name: event.target.value })}
          />
        </Field>
        <Field label="Phone number">
          <input
            type="tel"
            className={inputClass}
            value={details.phone_number}
            onChange={(event) => setDetails({ ...details, phone_number: event.target.value })}
          />
        </Field>
        <button type="button" onClick={saveDetails} className={buttonClass}>
          Save changes
        </button>
      </Card>

      <Card className="space-y-4">
        <h2 className="text-sm font-semibold">Change password</h2>
        <Field label="Current password" error={errors.current_password}>
          <input
            type="password"
            autoComplete="current-password"
            className={inputClass}
            value={passwords.current_password}
            onChange={(event) => setPasswords({ ...passwords, current_password: event.target.value })}
          />
        </Field>
        <Field label="New password" hint="At least 10 characters" error={errors.new_password}>
          <input
            type="password"
            autoComplete="new-password"
            className={inputClass}
            value={passwords.new_password}
            onChange={(event) => setPasswords({ ...passwords, new_password: event.target.value })}
          />
        </Field>
        <Field label="Confirm new password" error={errors.new_password_confirm}>
          <input
            type="password"
            autoComplete="new-password"
            className={inputClass}
            value={passwords.new_password_confirm}
            onChange={(event) =>
              setPasswords({ ...passwords, new_password_confirm: event.target.value })
            }
          />
        </Field>
        <button type="button" onClick={changePassword} className={secondaryButtonClass}>
          Change password
        </button>
      </Card>
    </div>
  );
}
