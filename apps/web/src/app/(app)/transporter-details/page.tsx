'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Download, Truck } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { StatusBadge } from '@/components/ui/badge';
import { LinkButton } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DataTable, type Column } from '@/components/ui/data-table';
import { Input, Select } from '@/components/ui/input';
import { EmptyState, PageHeader } from '@/components/ui/page-header';
import { Pagination } from '@/components/ui/pagination';
import { SearchInput } from '@/components/ui/search-input';
import { StatCard } from '@/components/ui/stat-card';
import { TransporterPaymentDialog } from '@/features/transporter-details/transporter-payment-dialog';
import { api, fileUrl } from '@/lib/api';
import { cn } from '@/lib/cn';
import { fmtDate, fmtVehicle, inr, inrCompact, lrLabel, round2 } from '@/lib/format';
import { DEALER_POD_STATUS, PAYMENT_STATUS, POD_STATUS } from '@/lib/labels';
import { useTransporters } from '@/lib/queries';
import type { ConsignmentRow, Paginated, ReportResult } from '@/lib/types';

/** Paid date when paid, otherwise an "Unpaid" badge – replaces the separate status columns. */
function PaidDate({ status, date }: { status: ConsignmentRow['advanceStatus']; date: string | null }) {
  return status === 'PAID' ? <span className="whitespace-nowrap">{fmtDate(date)}</span> : <StatusBadge map={PAYMENT_STATUS} value={status} />;
}

// Column order follows the client's Transporter sheet.
const columns: Column<ConsignmentRow>[] = [
  { key: 'lr', header: 'LR No.', cell: (r) => <span className="font-medium">{lrLabel(r)}</span>, hideOnMobile: true },
  { key: 'date', header: 'Date', cell: (r) => <span className="whitespace-nowrap">{fmtDate(r.consignmentDate)}</span> },
  { key: 'transporter', header: 'Transporter', cell: (r) => <span className="line-clamp-1">{r.transporter.name}</span> },
  { key: 'route', header: 'Route', cell: (r) => <span className="whitespace-nowrap">{r.fromLocation} → {r.toLocation}</span>, hideOnMobile: true },
  { key: 'dest', header: 'Actual Destination', cell: (r) => r.actualDestination || '—', hideOnMobile: true },
  {
    key: 'freight',
    header: 'Freight',
    align: 'right',
    cell: (r) => (
      <span className="flex flex-col items-end tabular">
        {inr(r.transporterPayable)}
        {r.transporterPayable !== r.freight && <span className="text-[11px] text-ink-soft">incl. extras</span>}
      </span>
    ),
  },
  { key: 'advance', header: 'Advance', align: 'right', cell: (r) => <span className="tabular">{inr(r.advance)}</span> },
  { key: 'advPaid', header: 'Advance Payment Paid Date', cell: (r) => <PaidDate status={r.advanceStatus} date={r.advancePaidOn} /> },
  { key: 'balance', header: 'Balance', align: 'right', cell: (r) => <span className="tabular">{inr(round2(r.transporterPayable - r.advance))}</span> },
  { key: 'balPaid', header: 'Balance Payment Paid Date', cell: (r) => <PaidDate status={r.balanceStatus} date={r.balancePaidOn} /> },
  { key: 'pod', header: 'Original POD', cell: (r) => <StatusBadge map={POD_STATUS} value={r.podStatus} /> },
  { key: 'dealerPod', header: 'Dealer POD', cell: (r) => <StatusBadge map={DEALER_POD_STATUS} value={r.dealerPodStatus} /> },
];

function TransporterDetails() {
  const params = useSearchParams();
  const { data: transporters } = useTransporters();
  const [f, setF] = useState({
    search: params.get('search') ?? '',
    transporterId: '',
    from: '',
    to: '',
    advanceStatus: '',
    balanceStatus: '',
    podStatus: '',
  });
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<ConsignmentRow | null>(null);
  const set = (patch: Partial<typeof f>) => {
    setF((prev) => ({ ...prev, ...patch }));
    setPage(1);
  };
  const reportFilters = { transporterId: f.transporterId, from: f.from, to: f.to, advanceStatus: f.advanceStatus, balanceStatus: f.balanceStatus, podStatus: f.podStatus };

  const { data, isLoading, isFetching } = useQuery({
    queryKey: ['consignments', 'transporter-details', f, page],
    queryFn: () => api<Paginated<ConsignmentRow>>('/consignments', { query: { ...f, page, pageSize: 25 } }),
    placeholderData: keepPreviousData,
  });
  const { data: summary } = useQuery({
    queryKey: ['report', 'transporter-payments', reportFilters],
    queryFn: () => api<ReportResult>('/reports/transporter-payments', { query: reportFilters }),
    placeholderData: keepPreviousData,
  });
  const sv = (label: string) => summary?.summary.find((s) => s.label === label)?.value ?? 0;
  const xlsx = (extra: Record<string, string>) => fileUrl('/reports/transporter-payments', { ...reportFilters, ...extra, format: 'xlsx' });

  return (
    <>
      <PageHeader
        title="Transporter Wise Details"
        description="Freight, advance and balance for every consignment. Tap a row to update a payment or POD."
        actions={
          <LinkButton href={xlsx({})} download variant="secondary" icon={<Download className="size-4" />}>
            Export Excel
          </LinkButton>
        }
      />

      <div className="mb-5 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard label="Consignments" value={sv('Consignments')} />
        <StatCard label="Total Payable" value={inrCompact(sv('Total payable'))} />
        <StatCard label="Advance Due" value={inrCompact(sv('Advance due'))} tone={sv('Advance due') ? 'warn' : 'good'} />
        <StatCard label="Balance Due" value={inrCompact(sv('Balance due'))} tone={sv('Balance due') ? 'bad' : 'good'} />
      </div>

      <Card>
        <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 sm:p-5 lg:grid-cols-4">
          <SearchInput value={f.search} onChange={(v) => set({ search: v })} placeholder="LR or vehicle no." className="sm:col-span-2 lg:col-span-1" />
          <Select aria-label="Transporter" value={f.transporterId} onChange={(e) => set({ transporterId: e.target.value })}>
            <option value="">All transporters</option>
            {transporters?.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </Select>
          <Input type="date" aria-label="From date" value={f.from} onChange={(e) => set({ from: e.target.value })} />
          <Input type="date" aria-label="To date" value={f.to} onChange={(e) => set({ to: e.target.value })} />
          <Select aria-label="Advance status" value={f.advanceStatus} onChange={(e) => set({ advanceStatus: e.target.value })}>
            <option value="">Advance: any</option>
            <option value="UNPAID">Advance unpaid</option>
            <option value="PAID">Advance paid</option>
          </Select>
          <Select aria-label="Balance status" value={f.balanceStatus} onChange={(e) => set({ balanceStatus: e.target.value })}>
            <option value="">Balance: any</option>
            <option value="UNPAID">Balance unpaid</option>
            <option value="PAID">Balance paid</option>
          </Select>
          <Select aria-label="POD status" value={f.podStatus} onChange={(e) => set({ podStatus: e.target.value })}>
            <option value="">POD: any</option>
            <option value="NOT_RECEIVED">Original POD not received</option>
            <option value="RECEIVED">Original POD received</option>
          </Select>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-ink-soft">Reports:</span>
            <a download className="font-medium text-brand-600 hover:underline" href={xlsx({ advanceStatus: 'UNPAID' })}>Advance</a>
            <a download className="font-medium text-brand-600 hover:underline" href={xlsx({ balanceStatus: 'UNPAID' })}>Balance</a>
            <a download className="font-medium text-brand-600 hover:underline" href={xlsx({ podStatus: 'NOT_RECEIVED' })}>POD</a>
          </div>
        </div>
        <div className={cn('border-t border-line transition-opacity', isFetching && 'opacity-60')}>
          <DataTable
            columns={columns}
            rows={data?.items}
            loading={isLoading}
            rowKey={(r) => r.id}
            onRowClick={setEditing}
            mobileTitle={(r) => `LR ${lrLabel(r)}`}
            mobileAside={(r) => <span className="font-mono text-xs text-ink-soft">{fmtVehicle(r.vehicleNo)}</span>}
            empty={<EmptyState icon={<Truck className="size-5" />} title="No consignments match these filters" />}
          />
        </div>
        {data && <Pagination page={page} pageSize={data.pageSize} total={data.total} onChange={setPage} />}
      </Card>

      <TransporterPaymentDialog row={editing} onClose={() => setEditing(null)} />
    </>
  );
}

export default function TransporterDetailsPage() {
  return (
    <Suspense>
      <TransporterDetails />
    </Suspense>
  );
}
