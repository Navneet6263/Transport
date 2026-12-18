'use client';

import { CheckCircle2, FileWarning, Wallet } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Card, CardHeader } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/spinner';
import { cn } from '@/lib/cn';
import { inr } from '@/lib/format';
import type { DashboardData } from '@/lib/types';

/**
 * Client highlights: original POD pending more than 15 days from the consignment date,
 * and customer payment pending more than 30 days from the invoice date.
 */
export function AttentionCards({ alerts }: { alerts?: DashboardData['alerts'] }) {
  if (!alerts) {
    return (
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Skeleton className="h-44 rounded-[var(--radius-card)]" />
        <Skeleton className="h-44 rounded-[var(--radius-card)]" />
      </div>
    );
  }
  const { podLate, duesLate } = alerts;

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <AlertCard
        tone={podLate.count ? 'amber' : 'green'}
        icon={<FileWarning className="size-4.5" />}
        title={`POD Pending Over ${alerts.podDays} Days`}
        description={podLate.count ? `${podLate.count} consignment${podLate.count > 1 ? 's' : ''} – follow up with the transporter` : 'Nothing overdue'}
        href="/reports/pod-pending"
        empty={!podLate.count}
      >
        {podLate.items.map((p) => (
          <Row key={p.id} href={`/consignments/${p.id}`} title={`LR ${p.lrNo}`} sub={p.transporter} aside={`${p.days} days`} />
        ))}
      </AlertCard>
      <AlertCard
        tone={duesLate.count ? 'red' : 'green'}
        icon={<Wallet className="size-4.5" />}
        title={`Payment Pending Over ${alerts.dueDays} Days`}
        description={
          duesLate.count ? `${duesLate.count} invoice${duesLate.count > 1 ? 's' : ''} · ${inr(duesLate.amount)} to collect` : 'Nothing overdue'
        }
        href="/reports/outstanding"
        empty={!duesLate.count}
      >
        {duesLate.items.map((d) => (
          <Row key={d.id} href={`/invoices/${d.id}`} title={d.customer} sub={`${d.invoiceNo} · ${d.days} days`} aside={inr(d.due)} />
        ))}
      </AlertCard>
    </div>
  );
}

const TONES = {
  amber: 'bg-amber-50 text-amber-700',
  red: 'bg-red-50 text-red-600',
  green: 'bg-emerald-50 text-emerald-600',
};

function AlertCard(props: {
  tone: keyof typeof TONES;
  icon: ReactNode;
  title: string;
  description: string;
  href: string;
  empty: boolean;
  children: ReactNode;
}) {
  return (
    <Card className={cn(!props.empty && props.tone === 'red' && 'border-red-200', !props.empty && props.tone === 'amber' && 'border-amber-200')}>
      <CardHeader
        title={props.title}
        description={props.description}
        icon={<span className={cn('grid size-9 place-items-center rounded-xl', TONES[props.tone])}>{props.icon}</span>}
        action={
          !props.empty && (
            <Link href={props.href} className="text-sm font-medium text-brand-600 hover:text-brand-700">
              View All
            </Link>
          )
        }
      />
      {props.empty ? (
        <p className="flex items-center gap-2 px-5 pb-5 pt-3 text-sm text-ink-soft sm:px-6">
          <CheckCircle2 className="size-4 text-emerald-500" /> All clear.
        </p>
      ) : (
        <ul className="mt-3 divide-y divide-line border-t border-line">{props.children}</ul>
      )}
    </Card>
  );
}

function Row({ href, title, sub, aside }: { href: string; title: string; sub: string; aside: string }) {
  return (
    <li>
      <Link href={href} className="flex items-center justify-between gap-3 px-5 py-2.5 text-sm hover:bg-zinc-50 sm:px-6">
        <span className="min-w-0">
          <span className="block truncate font-medium">{title}</span>
          <span className="block truncate text-xs text-ink-soft">{sub}</span>
        </span>
        <span className="shrink-0 tabular font-medium">{aside}</span>
      </Link>
    </li>
  );
}
