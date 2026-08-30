import { redirect } from 'next/navigation';

import { AppNav } from '@/components/AppNav';
import { serverFetch, isAuthenticated } from '@/lib/api-server';
import type { User } from '@/lib/types';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  if (!isAuthenticated()) redirect('/login');

  let user: User;
  try {
    user = await serverFetch<User>('/api/v1/profile/');
  } catch {
    redirect('/login');
  }

  return (
    <div className="min-h-screen">
      <AppNav user={user} />
      <main className="mx-auto max-w-5xl px-6 py-10">{children}</main>
    </div>
  );
}
