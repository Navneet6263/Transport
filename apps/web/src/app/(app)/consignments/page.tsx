'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ClipboardList, Plus, SlidersHorizontal } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useState } from 'react';
import { Button, LinkButton } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DataTable } from '@/components/ui/data-table';
import { Input, Select } from '@/components/ui/input';
import { EmptyState, PageHeader } from '@/components/ui/page-header';
import { Pagination } from '@/components/ui/pagination';
import { SearchInput } from '@/components/ui/search-input';
import { tripColumns } from '@/features/consignments/trip-columns';
import { api } from '@/lib/api';
import { cn } from '@/lib/cn';
import { fmtVehicle, lrLabel } from '@/lib/format';
import { useCustomers, useTransporters } from '@/lib/queries';
import type { ConsignmentRow, Paginated } from '@/lib/types';

const FILTER_KEYS = ['search', 'from', 'to', 'customerId', 'transporterId', 'podStatus', 'invoiced'] as const;
type FilterKey = (typeof FILTER_KEYS)[number];

function TripsList() {
  const router = useRouter();
  const params = useSearchParams();
  const [page, setPage] = useState(1);
  const [showFilters, setShowFilters] = useState(false);
  const { data: customers } = useCustomers();
  const { data: transporters } = useTransporters();

  // Filters live in the URL so they survive refresh and can be shared / bookmarked.
  const filters = Object.fromEntries(FILTER_KEYS.map((k) => [k, params.get(k) ?? ''])) as Record<FilterKey, string>;
  const setFilter = useCallback(
    (key: FilterKey, value: string) => {
      const next = new URLSearchParams(params.toString());
      if (value) next.set(key, value);
      else next.delete(key);
      setPage(1);
      router.replace(`/consignments?${next.toString()}`, { scroll: false });
    },
    [params, router],
  );
  const activeCount = FILTER_KEYS.filter((k) => k !== 'search' && filters[k]).length;

  const { data, isLoading, isFetching } = useQuery({
    queryKey: ['consignments', filters, page],
    queryFn: () => api<Paginated<ConsignmentRow>>('/consignments', { query: { ...filters, page, pageSize: 25 } }),
    placeholderData: keepPreviousData,
  });

  return (
    <>
      <PageHeader
        title="Daily Vehicle Loaded"
        description="Every vehicle loaded, with its LR, charges and transporter."
        actions={
          <LinkButton href="/consignments/new" icon={<Plus className="size-4" />}>
            Add Consignment
          </LinkButton>
        }
      />

      <Card>
        <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:p-5">
          <SearchInput
            value={filters.search}
            onChange={(v) => setFilter('search', v)}
            placeholder="Search LR, vehicle, consignor, city…"
            className="flex-1"
          />
          <Button
            variant="secondary"
            onClick={() => setShowFilters((s) => !s)}
            icon={<SlidersHorizontal className="size-4" />}
            className={cn(activeCount && 'border-brand-500 text-brand-700')}
          >
            Filters{activeCount ? ` (${activeCount})` : ''}
          </Button>
        </div>

        {showFilters && (
          <div className="grid grid-cols-1 gap-3 border-t border-line p-4 sm:grid-cols-2 sm:p-5 lg:grid-cols-6">
            <Input type="date" aria-label="From date" value={filters.from} onChange={(e) => setFilter('from', e.target.value)} />
            <Input type="date" aria-label="To date" value={filters.to} onChange={(e) => setFilter('to', e.target.value)} />
            <Select aria-label="Bill to Party" value={filters.customerId} onChange={(e) => setFilter('customerId', e.target.value)}>
              <option value="">All customers</option>
              {customers?.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
            <Select aria-label="Transporter" value={filters.transporterId} onChange={(e) => setFilter('transporterId', e.target.value)}>
              <option value="">All transporters</option>
              {transporters?.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </Select>
            <Select aria-label="POD status" value={filters.podStatus} onChange={(e) => setFilter('podStatus', e.target.value)}>
              <option value="">Any POD status</option>
              <option value="NOT_RECEIVED">POD pending</option>
              <option value="RECEIVED">POD received</option>
            </Select>
            <Select aria-label="Invoiced" value={filters.invoiced} onChange={(e) => setFilter('invoiced', e.target.value)}>
              <option value="">Invoiced or not</option>
              <option value="no">Not invoiced</option>
              <option value="yes">Invoiced</option>
            </Select>
            {activeCount > 0 && (
              <Button variant="ghost" size="sm" className="justify-self-start" onClick={() => router.replace('/consignments')}>
                Clear filters
              </Button>
            )}
          </div>
        )}

        <div className={cn('border-t border-line transition-opacity', isFetching && 'opacity-60')}>
          <DataTable
            columns={tripColumns}
            rows={data?.items}
            loading={isLoading}
            rowKey={(r) => r.id}
            onRowClick={(r) => router.push(`/consignments/${r.id}`)}
            mobileTitle={(r) => lrLabel(r)}
            mobileAside={(r) => <span className="font-mono text-xs text-ink-soft">{fmtVehicle(r.vehicleNo)}</span>}
            empty={
              <EmptyState
                icon={<ClipboardList className="size-5" />}
                title={filters.search || activeCount ? 'No consignments match' : 'No consignments yet'}
                description={filters.search || activeCount ? 'Try a different search or clear filters.' : 'Add the first vehicle loaded.'}
                action={!filters.search && !activeCount ? <LinkButton href="/consignments/new">Add Consignment</LinkButton> : undefined}
              />
            }
          />
        </div>
        {data && <Pagination page={page} pageSize={data.pageSize} total={data.total} onChange={setPage} />}
      </Card>
    </>
  );
}

export default function ConsignmentsPage() {
  return (
    <Suspense>
      <TripsList />
    </Suspense>
  );
}
