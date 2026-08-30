'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';

import { authCall } from '@/lib/api-client';
import type { User } from '@/lib/types';

const STUDENT_LINKS = [
  { href: '/dashboard', label: 'Dashboard' },
  { href: '/requests', label: 'Requests' },
  { href: '/subscription', label: 'Subscription' },
  { href: '/profile', label: 'Profile' },
];

const HELPER_LINKS = [
  { href: '/helper/dashboard', label: 'Dashboard' },
  { href: '/helper/requests', label: 'Assigned work' },
  { href: '/profile', label: 'Profile' },
];

export function AppNav({ user }: { user: User }) {
  const pathname = usePathname();
  const router = useRouter();
  const links = user.role === 'HELPER' ? HELPER_LINKS : STUDENT_LINKS;

  async function signOut() {
    await authCall('/api/auth/logout').catch(() => undefined);
    router.push('/login');
    router.refresh();
  }

  return (
    <header className="border-b border-line bg-white">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-6 gap-y-2 px-6 py-3">
        <Link href={links[0]!.href} className="text-sm font-semibold tracking-tight">
          Student Assistance
        </Link>
        <nav className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
          {links.map((link) => {
            const active = pathname === link.href || pathname.startsWith(`${link.href}/`);
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? 'page' : undefined}
                className={active ? 'font-medium text-ink' : 'text-muted hover:text-ink'}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>
        <div className="ml-auto flex items-center gap-4 text-sm">
          <span className="hidden text-muted sm:inline">{user.email}</span>
          <button type="button" onClick={signOut} className="text-muted underline underline-offset-2 hover:text-ink">
            Sign out
          </button>
        </div>
      </div>
    </header>
  );
}
