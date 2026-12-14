'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Download, FileSpreadsheet, Printer } from 'lucide-react';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { Button, LinkButton } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState, PageHeader } from '@/components/ui/page-header';
import { PageLoader } from '@/components/ui/spinner';
import { StatCard } from '@/components/ui/stat-card';
import { ReportFilters, type FilterValues } from '@/features/reports/report-filters';
import { formatCell, ReportTable } from '@/features/reports/report-table';
import { api, fileUrl } from '@/lib/api';
import { cn } from '@/lib/cn';
import { firstOfMonthISO, todayISO } from '@/lib/format';
import type { ReportMeta, ReportResult } from '@/lib/types';

export default function ReportPage() {
  const { key } = useParams<{ key: string }>();
  const { data: catalogue } = useQuery({ queryKey: ['reports-catalogue'], queryFn: () => api<ReportMeta[]>('/reports') });
  const meta = catalogue?.find((r) => r.key === key);
  const [filters, setFilters] = useState<FilterValues>({ from: firstOfMonthISO(), to: todayISO() });
  const query = meta?.filters.includes('date') ? filters : { ...filters, from: undefined, to: undefined };

  const { data: report, isFetching, error } = useQuery({
    queryKey: ['report', key, query],
    queryFn: () => api<ReportResult>(`/reports/${key}`, { query }),
    enabled: !!meta,
    placeholderData: keepPreviousData,
  });

  if (catalogue && !meta) {
    return <EmptyState title="Report not available" description="It may be restricted to admins." />;
  }
  if (!meta) return <PageLoader />;

  return (
    <>
      <PageHeader
        back={{ href: '/reports', label: 'Reports' }}
        title={meta.title}
        description={meta.description}
        actions={
          <>
            <Button variant="secondary" icon={<Printer className="size-4" />} onClick={() => window.print()} className="print:hidden">
              Print
            </Button>
            <LinkButton href={fileUrl(`/reports/${key}`, { ...query, format: 'xlsx' })} download icon={<Download className="size-4" />}>
              Excel
            </LinkButton>
          </>
        }
      />

      {meta.filters.length > 0 && (
        <Card className="mb-5 p-4 sm:p-5 print:hidden">
          <ReportFilters filters={meta.filters} value={filters} onChange={setFilters} />
        </Card>
      )}

      {error ? (
        <EmptyState title="Could not load the report" description={(error as Error).message} />
      ) : !report ? (
        <PageLoader />
      ) : (
        <div className={cn('space-y-5 transition-opacity', isFetching && 'opacity-60')}>
          <div className="grid grid-cols-1 gap-3 min-[400px]:grid-cols-2 sm:gap-4 lg:grid-cols-4">
            {report.summary.map((s) => (
              <StatCard key={s.label} label={s.label} value={formatCell(s.value, s.type)} tone={s.tone ?? 'default'} compact />
            ))}
          </div>
          <Card>
            <div className="flex items-center justify-between gap-3 px-5 py-4 sm:px-6">
              <p className="text-sm text-ink-soft">
                {report.subtitle} · {report.rows.length} row{report.rows.length === 1 ? '' : 's'}
              </p>
            </div>
            <div className="border-t border-line">
              {report.rows.length ? (
                <ReportTable report={report} />
              ) : (
                <EmptyState icon={<FileSpreadsheet className="size-5" />} title="Nothing to show" description="Try a wider date range or fewer filters." />
              )}
            </div>
          </Card>
        </div>
      )}
    </>
  );
}
