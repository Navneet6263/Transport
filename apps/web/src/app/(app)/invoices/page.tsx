'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { FileText, Plus } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { StatusBadge } from '@/components/ui/badge';
import { LinkButton } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DataTable, type Column } from '@/components/ui/data-table';
import { EmptyState, PageHeader } from '@/components/ui/page-header';
import { Pagination } from '@/components/ui/pagination';
import { SearchInput } from '@/components/ui/search-input';
import { Tabs } from '@/components/ui/tabs';
import { api } from '@/lib/api';
import { cn } from '@/lib/cn';
import { fmtDate, inr } from '@/lib/format';
import { COLLECTION_STATUS, INVOICE_STATUS } from '@/lib/labels';
import type { InvoiceRow, InvoiceStatus, Paginated } from '@/lib/types';

type Tab = 'ALL' | InvoiceStatus;
const TABS: Array<{ value: Tab; label: string }> = [
  { value: 'ALL', label: 'All' },
  { value: 'PENDING_APPROVAL', label: 'Awaiting approval' },
  { value: 'DRAFT', label: 'Drafts' },
  { value: 'APPROVED', label: 'Approved' },
  { value: 'REJECTED', label: 'Rejected' },
  { value: 'CANCELLED', label: 'Cancelled' },
];

const columns: Column<InvoiceRow>[] = [
  { key: 'no', header: 'Invoice No.', cell: (r) => <span className="font-medium">{r.invoiceNo}</span>, hideOnMobile: true },
  { key: 'date', header: 'Date', cell: (r) => fmtDate(r.invoiceDate) },
  { key: 'customer', header: 'Bill to Party', cell: (r) => <span className="line-clamp-1">{r.customer.name}</span> },
  { key: 'lrs', header: 'LRs', align: 'center', cell: (r) => r._count.consignments, hideOnMobile: true },
  { key: 'amount', header: 'Payable', align: 'right', cell: (r) => <span className="tabular">{inr(r.totalAmount)}</span> },
  {
    key: 'collection',
    header: 'Payment',
    cell: (r) => (r.status === 'APPROVED' ? <StatusBadge map={COLLECTION_STATUS} value={r.collectionStatus} /> : <span className="text-ink-soft">—</span>),
  },
  { key: 'status', header: 'Status', cell: (r) => <StatusBadge map={INVOICE_STATUS} value={r.status} />, hideOnMobile: true },
];

function InvoicesList() {
  const router = useRouter();
  const params = useSearchParams();
  const [tab, setTab] = useState<Tab>((params.get('status') as Tab) || 'ALL');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const { data, isLoading, isFetching } = useQuery({
    queryKey: ['invoices', tab, search, page],
    queryFn: () =>
      api<Paginated<InvoiceRow>>('/invoices', { query: { status: tab === 'ALL' ? undefined : tab, search, page, pageSize: 25 } }),
    placeholderData: keepPreviousData,
  });

  return (
    <>
      <PageHeader
        title="Invoices"
        description="Generate invoices from LRs, get them approved and track payment."
        actions={
          <LinkButton href="/invoices/new" icon={<Plus className="size-4" />}>
            Generate invoice
          </LinkButton>
        }
      />
      <Card>
        <div className="flex flex-col gap-3 p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
          <Tabs
            value={tab}
            onChange={(v) => {
              setTab(v);
              setPage(1);
            }}
            items={TABS}
          />
          <SearchInput
            value={search}
            onChange={(v) => {
              setSearch(v);
              setPage(1);
            }}
            placeholder="Invoice no., customer or LR no."
            className="lg:w-80"
          />
        </div>
        <div className={cn('border-t border-line transition-opacity', isFetching && 'opacity-60')}>
          <DataTable
            columns={columns}
            rows={data?.items}
            loading={isLoading}
            rowKey={(r) => r.id}
            onRowClick={(r) => router.push(`/invoices/${r.id}`)}
            mobileTitle={(r) => r.invoiceNo}
            mobileAside={(r) => <StatusBadge map={INVOICE_STATUS} value={r.status} />}
            empty={
              <EmptyState
                icon={<FileText className="size-5" />}
                title="No invoices here"
                description={tab === 'PENDING_APPROVAL' ? 'Nothing is waiting for approval.' : 'Generate an invoice from your LRs.'}
              />
            }
          />
        </div>
        {data && <Pagination page={page} pageSize={data.pageSize} total={data.total} onChange={setPage} />}
      </Card>
    </>
  );
}

export default function InvoicesPage() {
  return (
    <Suspense>
      <InvoicesList />
    </Suspense>
  );
}
