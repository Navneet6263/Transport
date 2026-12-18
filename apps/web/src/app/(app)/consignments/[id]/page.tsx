'use client';

import { useQuery } from '@tanstack/react-query';
import { FileText, Pencil, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import { Badge, StatusBadge } from '@/components/ui/badge';
import { Button, LinkButton } from '@/components/ui/button';
import { Card, CardBody, CardHeader, DataItem } from '@/components/ui/card';
import { useConfirm } from '@/components/ui/confirm';
import { PageHeader } from '@/components/ui/page-header';
import { PageLoader } from '@/components/ui/spinner';
import { DocumentsPanel } from '@/features/consignments/documents-panel';
import { TransporterPaymentDialog } from '@/features/transporter-details/transporter-payment-dialog';
import { api } from '@/lib/api';
import { fmtDate, fmtVehicle, inr, lrLabel, round2 } from '@/lib/format';
import { DEALER_POD_STATUS, INVOICE_STATUS, PAYMENT_STATUS, POD_STATUS } from '@/lib/labels';
import { useAction } from '@/lib/queries';
import type { Consignment } from '@/lib/types';
import { useMe } from '@/lib/use-me';

const LOCKED = ['PENDING_APPROVAL', 'APPROVED'];

export default function ConsignmentDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const confirm = useConfirm();
  const { isAdmin } = useMe();
  const [payOpen, setPayOpen] = useState(false);
  const { data: c } = useQuery({ queryKey: ['consignment', id], queryFn: () => api<Consignment>(`/consignments/${id}`) });

  const remove = useAction(() => api(`/consignments/${id}`, { method: 'DELETE' }), {
    success: 'Consignment deleted',
    invalidate: [['consignments'], ['dashboard']],
    onSuccess: () => router.replace('/consignments'),
  });

  if (!c) return <PageLoader />;
  const locked = !!c.invoice && LOCKED.includes(c.invoice.status);
  const charges = [
    ['SRL Invoice Rate', c.srlRate, c.srlRateRemark],
    ['Extra Charges', c.extraCharges, c.extraChargesRemark],
    ['Detention Charges', c.detentionCharges, c.detentionRemark],
    ['Change In Delivery', c.changeDeliveryCharges, c.changeDeliveryRemark],
    ['Unloading Charges', c.unloadingCharges, c.unloadingRemark],
  ] as const;
  const paidOn = (status: string, date: string | null) => (status === 'PAID' ? `Paid ${fmtDate(date)}` : 'Unpaid');

  return (
    <>
      <PageHeader
        back={{ href: '/consignments', label: 'Daily Vehicle Loaded' }}
        title={
          <span className="flex flex-wrap items-center gap-3">
            LR {lrLabel(c)}
            <StatusBadge map={POD_STATUS} value={c.podStatus} />
            <StatusBadge map={DEALER_POD_STATUS} value={c.dealerPodStatus} />
          </span>
        }
        description={`${fmtDate(c.consignmentDate)} · ${c.fromLocation} → ${c.toLocation} · ${fmtVehicle(c.vehicleNo)}`}
        actions={
          <>
            {isAdmin && !c.invoice && (
              <Button
                variant="ghost"
                icon={<Trash2 className="size-4" />}
                loading={remove.isPending}
                onClick={async () => {
                  if (await confirm({ title: `Delete LR ${c.lrNo}?`, message: 'Its documents will be deleted too.', confirmLabel: 'Delete', tone: 'danger' }))
                    remove.mutate(undefined);
                }}
              >
                Delete
              </Button>
            )}
            {!locked && (
              <LinkButton href={`/consignments/${id}/edit`} variant="secondary" icon={<Pencil className="size-4" />}>
                Edit
              </LinkButton>
            )}
            {!c.invoice && (
              <LinkButton href={`/invoices/new?customerId=${c.customerId}&lr=${c.id}`} icon={<FileText className="size-4" />}>
                Create Invoice
              </LinkButton>
            )}
          </>
        }
      />

      {c.invoice && (
        <Link
          href={`/invoices/${c.invoice.id}`}
          className="mb-5 flex items-center justify-between gap-3 rounded-2xl border border-brand-100 bg-brand-50 px-4 py-3 text-sm text-brand-700"
        >
          <span>
            On invoice <strong>{c.invoice.invoiceNo}</strong>
            {locked && ' – locked for editing'}
          </span>
          <StatusBadge map={INVOICE_STATUS} value={c.invoice.status} />
        </Link>
      )}

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <Card>
            <CardHeader title="Consignment" />
            <CardBody>
              <dl className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3">
                <DataItem label="From" value={c.fromLocation} />
                <DataItem label="To" value={c.toLocation} />
                <DataItem label="Actual Destination" value={c.actualDestination} />
                <DataItem label="Material" value={c.materialType} />
                <DataItem label="Load Type" value={c.loadType} />
                <DataItem label="Vehicle" value={<span className="font-mono">{fmtVehicle(c.vehicleNo)}</span>} />
                <DataItem label="Consignor" value={c.consignorName} />
                <DataItem label="Consignee" value={c.consigneeName} />
                <DataItem label="Bill To Party" value={c.customer.name} />
                <DataItem label="Internal No." value={c.internalNo} />
                {c.invoiceNote && <DataItem label="Line On Invoice" value={<span className="whitespace-pre-line">{c.invoiceNote}</span>} />}
                <DataItem
                  className="col-span-2 sm:col-span-3"
                  label="Consignor Invoice No."
                  value={
                    c.consignorInvoiceNos.length ? (
                      <span className="flex flex-wrap gap-1.5">
                        {c.consignorInvoiceNos.map((n) => (
                          <Badge key={n}>{n}</Badge>
                        ))}
                      </span>
                    ) : null
                  }
                />
                {c.extraRemark && <DataItem className="col-span-2 sm:col-span-3" label="Remark" value={c.extraRemark} />}
              </dl>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Billing" description={`GST @ ${c.gstRate}%`} />
            <CardBody>
              <table className="w-full text-sm">
                <tbody>
                  {charges.map(([label, amount, remark]) => (
                    <tr key={label} className="border-b border-line/70 last:border-0">
                      <td className="py-2.5 pr-3">
                        {label}
                        {remark && <span className="block text-xs text-ink-soft">{remark}</span>}
                      </td>
                      <td className="py-2.5 text-right tabular">{amount ? inr(amount) : '—'}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="text-sm">
                  <tr>
                    <td className="pt-3 text-ink-soft">Taxable value</td>
                    <td className="pt-3 text-right tabular">{inr(c.taxableAmount)}</td>
                  </tr>
                  <tr>
                    <td className="py-1 text-ink-soft">GST</td>
                    <td className="py-1 text-right tabular">{inr(c.gstAmount)}</td>
                  </tr>
                  <tr className="text-base font-semibold">
                    <td className="pt-1">Total</td>
                    <td className="pt-1 text-right tabular">{inr(c.totalAmount)}</td>
                  </tr>
                </tfoot>
              </table>
            </CardBody>
          </Card>
        </div>

        <div className="space-y-5">
          <Card>
            <CardHeader title="Transporter" description={c.transporter.name} />
            <CardBody className="@container">
              <dl className="grid grid-cols-1 gap-4 @[15rem]:grid-cols-2">
                <DataItem label="Owner" value={c.transporter.ownerName} />
                <DataItem label="Phone" value={c.transporter.phone && <a href={`tel:${c.transporter.phone}`} className="text-brand-600">{c.transporter.phone}</a>} />
                <DataItem label="Freight" value={inr(c.freight)} />
                {c.transporterDetention > 0 && <DataItem label="Detention" value={inr(c.transporterDetention)} />}
                {c.transporterUnloading > 0 && <DataItem label="Unloading" value={inr(c.transporterUnloading)} />}
                {c.transporterExtraRun > 0 && <DataItem label="Extra Run" value={inr(c.transporterExtraRun)} />}
                <DataItem label="Total Payable" value={inr(c.transporterPayable)} />
                <DataItem label="Advance" value={inr(c.advance)} />
                <DataItem label="Balance" value={inr(round2(c.transporterPayable - c.advance))} />
                <DataItem label="Advance Payment" value={<StatusBadge map={PAYMENT_STATUS} value={c.advanceStatus} />} />
                <DataItem label="Advance Paid Date" value={paidOn(c.advanceStatus, c.advancePaidOn)} />
                <DataItem label="Balance Payment" value={<StatusBadge map={PAYMENT_STATUS} value={c.balanceStatus} />} />
                <DataItem label="Balance Paid Date" value={paidOn(c.balanceStatus, c.balancePaidOn)} />
                <DataItem label="Original POD" value={<StatusBadge map={POD_STATUS} value={c.podStatus} />} />
                <DataItem label="Dealer POD" value={<StatusBadge map={DEALER_POD_STATUS} value={c.dealerPodStatus} />} />
              </dl>
              <Button variant="secondary" size="sm" className="mt-4 w-full" onClick={() => setPayOpen(true)}>
                Update Payment & POD
              </Button>
            </CardBody>
          </Card>
          <DocumentsPanel consignmentId={c.id} documents={c.documents} canDelete={!locked} />
          <p className="px-1 text-xs text-ink-soft">
            Added by {c.createdBy.name} on {fmtDate(c.createdAt)}
          </p>
        </div>
      </div>
      <TransporterPaymentDialog row={payOpen ? c : null} onClose={() => setPayOpen(false)} />
    </>
  );
}
