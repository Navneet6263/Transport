'use client';

import { useQuery } from '@tanstack/react-query';
import { Plus, Trash2, Users } from 'lucide-react';
import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { useConfirm } from '@/components/ui/confirm';
import { DataTable, type Column } from '@/components/ui/data-table';
import { EmptyState, PageHeader } from '@/components/ui/page-header';
import { SearchInput } from '@/components/ui/search-input';
import { Tabs } from '@/components/ui/tabs';
import { PartyFormDialog } from '@/features/vendors/party-form-dialog';
import type { PartyKind } from '@/features/vendors/party-schema';
import { api } from '@/lib/api';
import { useAction } from '@/lib/queries';
import type { Customer, Transporter } from '@/lib/types';
import { useMe } from '@/lib/use-me';

type Party = Transporter | Customer;

export default function VendorsPage() {
  const { isAdmin } = useMe();
  const confirm = useConfirm();
  const [kind, setKind] = useState<PartyKind>('transporter');
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<Party | null>(null);
  const [creating, setCreating] = useState(false);
  const path = kind === 'transporter' ? '/transporters' : '/customers';
  const key = kind === 'transporter' ? 'transporters' : 'customers';

  const { data, isLoading } = useQuery({
    queryKey: [key, 'list', search],
    queryFn: () => api<Party[]>(path, { query: { search } }),
  });

  const remove = useAction((id: string) => api(`${path}/${id}`, { method: 'DELETE' }), { success: 'Deleted', invalidate: [[key]] });

  const columns: Column<Party>[] = [
    {
      key: 'name',
      header: 'Name',
      cell: (p) => (
        <span className="flex items-center gap-2">
          <span className="font-medium">{p.name}</span>
          {!p.isActive && <Badge>Inactive</Badge>}
        </span>
      ),
      hideOnMobile: true,
    },
    {
      key: 'contact',
      header: kind === 'transporter' ? 'Owner' : 'Contact person',
      cell: (p) => ('ownerName' in p ? p.ownerName : (p as Customer).contactPerson) || '—',
    },
    { key: 'phone', header: 'Mobile', cell: (p) => (p.phone ? <a href={`tel:${p.phone}`} onClick={(e) => e.stopPropagation()} className="text-brand-600">{p.phone}</a> : '—') },
    { key: 'gstin', header: 'GST No.', cell: (p) => <span className="font-mono text-[13px]">{p.gstin || '—'}</span>, hideOnMobile: true },
    { key: 'city', header: 'City', cell: (p) => [p.city, p.state].filter(Boolean).join(', ') || '—' },
    { key: 'trips', header: 'Consignments', align: 'center', cell: (p) => p._count?.consignments ?? 0, hideOnMobile: true },
    ...(isAdmin
      ? [
          {
            key: 'actions',
            header: '',
            align: 'right' as const,
            hideOnMobile: true,
            cell: (p: Party) =>
              (p._count?.consignments ?? 0) === 0 ? (
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Delete ${p.name}`}
                  onClick={async (e) => {
                    e.stopPropagation();
                    if (await confirm({ title: `Delete ${p.name}?`, confirmLabel: 'Delete', tone: 'danger' })) remove.mutate(p.id);
                  }}
                >
                  <Trash2 className="size-4" />
                </Button>
              ) : null,
          },
        ]
      : []),
  ];

  return (
    <>
      <PageHeader
        title="Create Vendor"
        description="Transporters we hire and customers we bill."
        actions={
          <Button icon={<Plus className="size-4" />} onClick={() => setCreating(true)}>
            Add {kind}
          </Button>
        }
      />
      <Card>
        <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <Tabs
            value={kind}
            onChange={(v) => {
              setKind(v);
              setSearch('');
            }}
            items={[
              { value: 'transporter', label: 'Transporters' },
              { value: 'customer', label: 'Customers (Bill to Party)' },
            ]}
          />
          <SearchInput value={search} onChange={setSearch} placeholder="Name, phone, GST or city" className="sm:w-72" />
        </div>
        <div className="border-t border-line">
          <DataTable
            columns={columns}
            rows={data}
            loading={isLoading}
            rowKey={(p) => p.id}
            onRowClick={setEditing}
            mobileTitle={(p) => p.name}
            mobileAside={(p) => (!p.isActive ? <Badge>Inactive</Badge> : null)}
            empty={
              <EmptyState
                icon={<Users className="size-5" />}
                title={search ? 'No matches' : `No ${kind}s yet`}
                action={!search ? <Button onClick={() => setCreating(true)}>Add {kind}</Button> : undefined}
              />
            }
          />
        </div>
      </Card>

      <PartyFormDialog kind={kind} open={creating || !!editing} party={editing} onClose={() => (setCreating(false), setEditing(null))} />
    </>
  );
}
