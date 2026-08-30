import type { Metadata } from 'next';

import './globals.css';

export const metadata: Metadata = {
  title: 'Student Assistance Platform',
  description:
    'Tutoring, feedback and project guidance for students. Track a request, talk it through, keep authorship of your own work.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
