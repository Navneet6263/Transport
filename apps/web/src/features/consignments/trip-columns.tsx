import Link from 'next/link';
import { StatusBadge } from '@/components/ui/badge';
import type { Column } from '@/components/ui/data-table';
import { fmtDate, fmtVehicle, inr, lrLabel } from '@/lib/format';
import { INVOICE_STATUS, POD_STATUS } from '@/lib/labels';
import type { ConsignmentRow } from '@/lib/types';

export const tripColumns: Column<ConsignmentRow>[] = [
  {
    key: 'lr',
    header: 'LR No.',
    cell: (r) => <span className="font-medium text-ink">{lrLabel(r)}</span>,
    hideOnMobile: true,
  },
  { key: 'date', header: 'Date', cell: (r) => <span className="whitespace-nowrap">{fmtDate(r.consignmentDate)}</span> },
  {
    key: 'route',
    header: 'Route',
    cell: (r) => (
      <span className="whitespace-nowrap">
        {r.fromLocation} <span className="text-ink-soft">→</span> {r.toLocation}
      </span>
    ),
  },
  { key: 'vehicle', header: 'Vehicle', cell: (r) => <span className="whitespace-nowrap font-mono text-[13px]">{fmtVehicle(r.vehicleNo)}</span>, hideOnMobile: true },
  { key: 'customer', header: 'Bill to Party', cell: (r) => <span className="line-clamp-1">{r.customer.name}</span> },
  { key: 'amount', header: 'Total', align: 'right', cell: (r) => <span className="tabular">{inr(r.totalAmount)}</span> },
  { key: 'pod', header: 'POD', cell: (r) => <StatusBadge map={POD_STATUS} value={r.podStatus} /> },
  {
    key: 'invoice',
    header: 'Invoice',
    cell: (r) =>
      r.invoice ? (
        <Link
          href={`/invoices/${r.invoice.id}`}
          onClick={(e) => e.stopPropagation()}
          className="inline-flex flex-col text-brand-600 hover:underline"
        >
          <span className="whitespace-nowrap text-[13px]">{r.invoice.invoiceNo}</span>
          <span className="sr-only">{INVOICE_STATUS[r.invoice.status].label}</span>
        </Link>
      ) : (
        <span className="text-ink-soft">Not invoiced</span>
      ),
  },
];
