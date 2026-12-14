import Link from 'next/link';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/spinner';
import { inr } from '@/lib/format';

export function TopDues({ data }: { data?: Array<{ name: string; due: number }> }) {
  const max = Math.max(1, ...(data ?? []).map((d) => d.due));
  return (
    <Card className="h-full">
      <CardHeader
        title="Top outstanding"
        description="Customers with the highest dues"
        action={
          <Link href="/reports/customer-outstanding" className="text-sm font-medium text-brand-600 hover:text-brand-700">
            View all
          </Link>
        }
      />
      <CardBody>
        {!data ? (
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-9" />
            ))}
          </div>
        ) : data.length === 0 ? (
          <p className="py-10 text-center text-sm text-ink-soft">No pending dues 🎉</p>
        ) : (
          <ul className="space-y-4">
            {data.map((d) => (
              <li key={d.name}>
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="truncate font-medium">{d.name}</span>
                  <span className="shrink-0 tabular text-red-600">{inr(d.due)}</span>
                </div>
                <div className="mt-1.5 h-1.5 rounded-full bg-zinc-100">
                  <div className="h-full rounded-full bg-red-400" style={{ width: `${(d.due / max) * 100}%` }} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardBody>
    </Card>
  );
}
