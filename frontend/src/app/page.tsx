import Link from 'next/link';

import { buttonClass, secondaryButtonClass } from '@/components/ui';

const STEPS = [
  { label: 'Submit', copy: 'Describe what you are stuck on, attach your brief, set a deadline at least five days out.' },
  { label: 'Track', copy: 'Watch the status change as a helper picks it up and works through it with you.' },
  { label: 'Discuss', copy: 'Ask for a call when writing is not enough. Your helper schedules it on Zoom.' },
  { label: 'Receive', copy: 'Download worked examples, annotated feedback and reading, then finish the work yourself.' },
];

export default function LandingPage() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-20">
      <p className="code mb-3 text-muted">Academic support, not ghostwriting</p>
      <h1 className="text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">
        Help understanding the work.
        <br />
        <span className="text-muted">You still write it.</span>
      </h1>
      <p className="mt-5 max-w-xl text-base leading-relaxed text-muted">
        Tutoring, methodology guidance, proofreading and debugging from a helper assigned to
        you. Submit a request, track it, talk it through, and download the support material.
        Your submission stays yours.
      </p>

      <div className="mt-8 flex flex-wrap gap-3">
        <Link href="/register" className={buttonClass}>Create an account</Link>
        <Link href="/pricing" className={secondaryButtonClass}>See plans</Link>
      </div>

      <section className="mt-16 border-t border-line pt-10">
        <h2 className="mb-6 text-xs font-semibold uppercase tracking-[0.12em] text-muted">
          How a request moves
        </h2>
        <ol className="space-y-5">
          {STEPS.map((step, index) => (
            <li key={step.label} className="flex gap-4">
              <span className="code shrink-0 pt-0.5 text-muted">
                {String(index + 1).padStart(2, '0')}
              </span>
              <div>
                <p className="font-medium">{step.label}</p>
                <p className="mt-0.5 text-sm text-muted">{step.copy}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-14 rounded-card border border-line bg-white p-5">
        <h2 className="text-sm font-semibold">What helpers do and do not do</h2>
        <div className="mt-3 grid gap-4 text-sm sm:grid-cols-2">
          <div>
            <p className="mb-1 font-medium text-accent">They will</p>
            <ul className="space-y-1 text-muted">
              <li>Explain concepts and worked examples</li>
              <li>Review your draft and give feedback</li>
              <li>Guide research and methodology</li>
              <li>Debug code alongside you</li>
              <li>Proofread and edit your writing</li>
            </ul>
          </div>
          <div>
            <p className="mb-1 font-medium text-muted">They will not</p>
            <ul className="space-y-1 text-muted">
              <li>Write graded work for you to hand in</li>
              <li>Sit an assessment in your name</li>
              <li>Help disguise who wrote something</li>
            </ul>
          </div>
        </div>
      </section>

      <footer className="mt-16 border-t border-line pt-6 text-sm text-muted">
        <Link href="/login" className="underline underline-offset-2 hover:text-ink">
          Already have an account? Sign in
        </Link>
      </footer>
    </main>
  );
}
