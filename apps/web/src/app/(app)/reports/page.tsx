'use client';

import { useQuery } from '@tanstack/react-query';
import { BarChart3, ChevronRight, FileSpreadsheet, Lock, Receipt, Truck, Wallet } from 'lucide-react';
import Link from 'next/link';
import { PageHeader } from '@/components/ui/page-header';
import { Skeleton } from '@/components/ui/spinner';
import { api } from '@/lib/api';
import type { ReportMeta } from '@/lib/types';

const GROUPS: Array<{ title: string; icon: React.ReactNode; keys: string[] }> = [
  { title: 'Consignments', icon: <BarChart3 className="size-4" />, keys: ['trips', 'pod-pending', 'profit'] },
  { title: 'Transporters', icon: <Truck className="size-4" />, keys: ['transporter-payments', 'transporter-summary'] },
  { title: 'Customers & Collections', icon: <Wallet className="size-4" />, keys: ['customer-outstanding', 'outstanding-daily', 'outstanding', 'collections'] },
  { title: 'GST', icon: <Receipt className="size-4" />, keys: ['gst-register'] },
];

export default function ReportsPage() {
  const { data } = useQuery({ queryKey: ['reports-catalogue'], queryFn: () => api<ReportMeta[]>('/reports') });

  return (
    <>
      <PageHeader title="Reports" description="Every report can be filtered, printed and downloaded as Excel." />
      {!data ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-24 rounded-[var(--radius-card)]" />
          ))}
        </div>
      ) : (
        <div className="space-y-8">
          {GROUPS.map((g) => {
            const reports = g.keys.map((k) => data.find((r) => r.key === k)).filter((r): r is ReportMeta => !!r);
            if (!reports.length) return null;
            return (
              <section key={g.title}>
                <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-ink-soft">
                  {g.icon} {g.title}
                </h2>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
                  {reports.map((r) => (
                    <Link
                      key={r.key}
                      href={`/reports/${r.key}`}
                      className="group flex items-start gap-4 rounded-[var(--radius-card)] border border-black/[0.06] bg-white p-5 shadow-[var(--shadow-card)] transition hover:-translate-y-0.5 hover:shadow-md"
                    >
                      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600">
                        <FileSpreadsheet className="size-5" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-1.5 font-medium">
                          {r.title}
                          {r.key === 'profit' && <Lock className="size-3.5 text-ink-soft" aria-label="Admin only" />}
                        </span>
                        <span className="mt-1 block text-sm text-ink-soft">{r.description}</span>
                      </span>
                      <ChevronRight className="mt-1 size-4 shrink-0 text-ink-soft transition group-hover:translate-x-0.5" />
                    </Link>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </>
  );
}
