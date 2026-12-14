import Link from 'next/link';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

type Tone = 'default' | 'good' | 'warn' | 'bad';

const TONE: Record<Tone, string> = {
  default: 'text-ink',
  good: 'text-emerald-600',
  warn: 'text-amber-600',
  bad: 'text-red-600',
};

interface StatCardProps {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  icon?: ReactNode;
  tone?: Tone;
  href?: string;
}

export function StatCard({ label, value, sub, icon, tone = 'default', href }: StatCardProps) {
  const body = (
    <>
      <div className="flex items-center justify-between gap-2">
        <p className="text-[13px] font-medium text-ink-soft">{label}</p>
        {icon && <span className="text-ink-soft/70">{icon}</span>}
      </div>
      <p className={cn('mt-2 text-2xl font-semibold tracking-tight tabular', TONE[tone])}>{value}</p>
      {sub && <p className="mt-1 text-xs text-ink-soft">{sub}</p>}
    </>
  );
  const cls =
    'block rounded-[var(--radius-card)] border border-black/[0.06] bg-white p-4 shadow-[var(--shadow-card)] sm:p-5';
  return href ? (
    <Link href={href} className={cn(cls, 'transition-transform hover:-translate-y-0.5 hover:shadow-md')}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}
