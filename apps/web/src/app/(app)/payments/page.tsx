'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Download, Plus, Wallet } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { Button, LinkButton } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { DataTable, type Column } from '@/components/ui/data-table';
import { Input, Select } from '@/components/ui/input';
import { EmptyState, PageHeader } from '@/components/ui/page-header';
import { Pagination } from '@/components/ui/pagination';
import { StatCard } from '@/components/ui/stat-card';
import { PaymentDialog } from '@/features/payments/payment-dialog';
import { api, fileUrl } from '@/lib/api';
import { fmtDate, inr, inrCompact } from '@/lib/format';
import { useCustomers } from '@/lib/queries';
import type { Paginated, Payment, ReportResult } from '@/lib/types';

const columns: Column<Payment>[] = [
  { key: 'date', header: 'Date', cell: (p) => fmtDate(p.paymentDate) },
  {
    key: 'invoice',
    header: 'Invoice',
    cell: (p) =>
      p.invoice && (
        <Link href={`/invoices/${p.invoice.id}`} onClick={(e) => e.stopPropagation()} className="text-brand-600 hover:underline">
          {p.invoice.invoiceNo}
        </Link>
      ),
  },
  { key: 'customer', header: 'Customer', cell: (p) => <span className="line-clamp-1">{p.invoice?.customer.name}</span> },
  { key: 'mode', header: 'Mode', cell: (p) => p.mode, hideOnMobile: true },
  { key: 'ref', header: 'Reference', cell: (p) => p.reference || '—', hideOnMobile: true },
  { key: 'tds', header: 'TDS', align: 'right', cell: (p) => <span className="tabular">{p.tdsAmount ? inr(p.tdsAmount) : '—'}</span>, hideOnMobile: true },
  { key: 'amount', header: 'Received', align: 'right', cell: (p) => <span className="font-medium tabular">{inr(p.amount)}</span> },
];

export default function PaymentsPage() {
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ customerId: '', from: '', to: '' });
  const [page, setPage] = useState(1);
  const { data: customers } = useCustomers();
  const set = (patch: Partial<typeof f>) => {
    setF((p) => ({ ...p, ...patch }));
    setPage(1);
  };

  const { data, isLoading } = useQuery({
    queryKey: ['payments', f, page],
    queryFn: () => api<Paginated<Payment>>('/payments', { query: { ...f, page, pageSize: 25 } }),
    placeholderData: keepPreviousData,
  });
  const { data: outstanding } = useQuery({
    queryKey: ['report', 'customer-outstanding', f.customerId],
    queryFn: () => api<ReportResult>('/reports/customer-outstanding', { query: { customerId: f.customerId } }),
  });
  const totalDue = outstanding?.summary.find((s) => s.label === 'Total outstanding')?.value ?? 0;
  const over90 = outstanding?.summary.find((s) => s.label === '90+ days')?.value ?? 0;

  return (
    <>
      <PageHeader
        title="Payments"
        description="Money received from customers, and what is still outstanding."
        actions={
          <Button icon={<Plus className="size-4" />} onClick={() => setOpen(true)}>
            Record payment
          </Button>
        }
      />

      <div className="mb-5 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard label="Total outstanding" value={inrCompact(totalDue)} tone={totalDue ? 'bad' : 'good'} href="/reports/outstanding" />
        <StatCard label="Over 90 days" value={inrCompact(over90)} tone={over90 ? 'bad' : 'good'} href="/reports/customer-outstanding" />
        <StatCard label="Customers with dues" value={outstanding?.rows.length ?? 0} href="/reports/customer-outstanding" />
        <Card className="flex flex-col justify-center gap-2 p-4 sm:p-5">
          <p className="text-[13px] font-medium text-ink-soft">Outstanding (Excel)</p>
          <div className="grid gap-2">
            <LinkButton size="sm" variant="secondary" className="w-full whitespace-nowrap" download href={fileUrl('/reports/outstanding', { format: 'xlsx', customerId: f.customerId })} icon={<Download className="size-3.5" />}>
              Invoices
            </LinkButton>
            <LinkButton size="sm" variant="secondary" className="w-full whitespace-nowrap" download href={fileUrl('/reports/customer-outstanding', { format: 'xlsx', customerId: f.customerId })} icon={<Download className="size-3.5" />}>
              Customers
            </LinkButton>
          </div>
        </Card>
      </div>

      <Card>
        <CardHeader title="Payment history" />
        <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-3 sm:p-5">
          <Select aria-label="Customer" value={f.customerId} onChange={(e) => set({ customerId: e.target.value })}>
            <option value="">All customers</option>
            {customers?.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
          <Input type="date" aria-label="From date" value={f.from} onChange={(e) => set({ from: e.target.value })} />
          <Input type="date" aria-label="To date" value={f.to} onChange={(e) => set({ to: e.target.value })} />
        </div>
        <div className="border-t border-line">
          <DataTable
            columns={columns}
            rows={data?.items}
            loading={isLoading}
            rowKey={(p) => p.id}
            mobileTitle={(p) => p.invoice?.invoiceNo}
            mobileAside={(p) => <span className="font-semibold tabular">{inr(p.amount)}</span>}
            empty={
              <EmptyState
                icon={<Wallet className="size-5" />}
                title="No payments recorded"
                description="Record a payment when a customer pays an approved invoice."
              />
            }
          />
        </div>
        {data && <Pagination page={page} pageSize={data.pageSize} total={data.total} onChange={setPage} />}
      </Card>

      <PaymentDialog open={open} onClose={() => setOpen(false)} />
    </>
  );
}
