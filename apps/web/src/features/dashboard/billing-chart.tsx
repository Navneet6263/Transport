'use client';

import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/spinner';
import { inr, inrCompact } from '@/lib/format';
import type { DashboardData } from '@/lib/types';

/** Lightweight bar chart (no chart library) – billing vs. freight for the last six months. */
export function BillingChart({ data }: { data?: DashboardData['chart'] }) {
  const showFreight = data?.some((d) => d.freight !== null);
  const max = Math.max(1, ...(data ?? []).flatMap((d) => [d.billing, d.freight ?? 0]));

  return (
    <Card className="h-full">
      <CardHeader
        title="Billing trend"
        description="Last 6 months"
        action={
          <div className="flex items-center gap-3 text-xs text-ink-soft">
            <span className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-sm bg-brand-600" /> Billing
            </span>
            {showFreight && (
              <span className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-sm bg-zinc-300" /> Freight
              </span>
            )}
          </div>
        }
      />
      <CardBody>
        {!data ? (
          <Skeleton className="h-52 w-full" />
        ) : (
          <div className="flex h-52 items-end gap-2 sm:gap-4" role="img" aria-label="Monthly billing chart">
            {data.map((m) => (
              <div key={m.label} className="flex h-full flex-1 flex-col items-center justify-end gap-2">
                <div className="flex h-full w-full items-end justify-center gap-1">
                  <div
                    title={`${m.label}: billing ${inr(m.billing)} · ${m.trips} consignments`}
                    className="w-full max-w-7 rounded-t-md bg-brand-600 transition-all"
                    style={{ height: `${Math.max(2, (m.billing / max) * 100)}%` }}
                  />
                  {showFreight && (
                    <div
                      title={`${m.label}: freight ${inr(m.freight ?? 0)}`}
                      className="w-full max-w-7 rounded-t-md bg-zinc-300 transition-all"
                      style={{ height: `${Math.max(2, ((m.freight ?? 0) / max) * 100)}%` }}
                    />
                  )}
                </div>
                <div className="text-center">
                  <p className="text-xs font-medium">{m.label}</p>
                  <p className="hidden text-[11px] text-ink-soft tabular sm:block">{inrCompact(m.billing)}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardBody>
    </Card>
  );
}
