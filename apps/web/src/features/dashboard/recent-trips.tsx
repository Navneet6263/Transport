'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ClipboardList } from 'lucide-react';
import { Card, CardHeader } from '@/components/ui/card';
import { DataTable } from '@/components/ui/data-table';
import { EmptyState } from '@/components/ui/page-header';
import { LinkButton } from '@/components/ui/button';
import { tripColumns } from '@/features/consignments/trip-columns';
import { fmtVehicle, lrLabel } from '@/lib/format';
import type { ConsignmentRow } from '@/lib/types';

export function RecentTrips({ rows, loading }: { rows?: ConsignmentRow[]; loading?: boolean }) {
  const router = useRouter();
  return (
    <Card>
      <CardHeader
        title="Recent Consignments"
        action={
          <Link href="/consignments" className="text-sm font-medium text-brand-600 hover:text-brand-700">
            View all
          </Link>
        }
      />
      <div className="mt-3">
        <DataTable
          columns={tripColumns.slice(0, 6)}
          rows={rows}
          loading={loading}
          rowKey={(r) => r.id}
          onRowClick={(r) => router.push(`/consignments/${r.id}`)}
          mobileTitle={(r) => lrLabel(r)}
          mobileAside={(r) => <span className="font-mono text-xs text-ink-soft">{fmtVehicle(r.vehicleNo)}</span>}
          empty={
            <EmptyState
              icon={<ClipboardList className="size-5" />}
              title="No consignments yet"
              description="Add the first vehicle loaded today."
              action={<LinkButton href="/consignments/new">Add Consignment</LinkButton>}
            />
          }
        />
      </div>
    </Card>
  );
}
