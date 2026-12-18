'use client';

import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardBody, CardHeader, DataItem } from '@/components/ui/card';
import { useConfirm } from '@/components/ui/confirm';
import { PageHeader } from '@/components/ui/page-header';
import { PageLoader } from '@/components/ui/spinner';
import { InvoiceActions } from '@/features/invoices/invoice-actions';
import { api } from '@/lib/api';
import { fmtDate, fmtDateTime, fmtVehicle, inr, lrLabel, round2 } from '@/lib/format';
import { COLLECTION_STATUS, INVOICE_STATUS, POD_STATUS } from '@/lib/labels';
import { useAction } from '@/lib/queries';
import type { InvoiceDetail } from '@/lib/types';
import { useMe } from '@/lib/use-me';

export default function InvoiceDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { isAdmin } = useMe();
  const confirm = useConfirm();
  const { data: inv } = useQuery({ queryKey: ['invoice', id], queryFn: () => api<InvoiceDetail>(`/invoices/${id}`) });
  const removePayment = useAction((pid: string) => api(`/payments/${pid}`, { method: 'DELETE' }), {
    success: 'Payment deleted',
    invalidate: [['invoice'], ['invoices'], ['payments'], ['dashboard'], ['report']],
  });

  if (!inv) return <PageLoader />;
  const balance = round2(inv.totalAmount - inv.amountReceived);

  return (
    <>
      <PageHeader
        back={{ href: '/invoices', label: 'Invoices' }}
        title={
          <span className="flex flex-wrap items-center gap-3">
            {inv.invoiceNo}
            <StatusBadge map={INVOICE_STATUS} value={inv.status} />
          </span>
        }
        description={`${fmtDate(inv.invoiceDate)} · ${inv.customer.name} · created by ${inv.createdBy.name}`}
      />
      <div className="mb-5">
        <InvoiceActions invoice={inv} />
      </div>

      {inv.status === 'REJECTED' && inv.rejectionNote && (
        <div className="mb-5 flex gap-3 rounded-2xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-800">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          <p>
            <strong>Sent back by admin:</strong> {inv.rejectionNote}
          </p>
        </div>
      )}
      {inv.status === 'APPROVED' && inv.approvedAt && (
        <div className="mb-5 flex gap-3 rounded-2xl border border-emerald-100 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
          <p>
            Approved & signed by <strong>{inv.approvedBy?.name}</strong> on {fmtDateTime(inv.approvedAt)}
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title={`LRs (${inv.items.length})`} />
          <CardBody className="px-0 sm:px-0">
            <ul className="divide-y divide-line">
              {inv.items.map(({ consignment: c, taxableAmount, gstAmount }) => (
                <li key={c.id} className="flex items-start gap-4 px-5 py-4 sm:px-6">
                  <div className="min-w-0 flex-1">
                    <Link href={`/consignments/${c.id}`} className="font-medium text-brand-600 hover:underline">
                      LR {lrLabel(c)}
                    </Link>
                    <p className="mt-0.5 truncate text-sm text-ink-soft">
                      {fmtDate(c.consignmentDate)} · {c.fromLocation} → {c.toLocation} · {fmtVehicle(c.vehicleNo)} · {c.materialType}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <StatusBadge map={POD_STATUS} value={c.podStatus} />
                      <span className="text-xs text-ink-soft">{c.documents.length} document{c.documents.length === 1 ? '' : 's'}</span>
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="font-semibold tabular">{inr(taxableAmount)}</p>
                    <p className="text-xs text-ink-soft tabular">GST {inr(gstAmount)}</p>
                  </div>
                </li>
              ))}
            </ul>
          </CardBody>
        </Card>

        <div className="space-y-5">
          <Card>
            <CardHeader title="Amount" description={`${inv.reverseCharge ? 'GST: Reverse Charge (RCM)' : `GST ${inv.gstRate}% on bill`} · ${inv.isCash ? 'Cash' : 'Credit'}`} />
            <CardBody>
              <dl className="space-y-2 text-sm">
                <Line label="Taxable Value" value={inr(inv.taxableAmount)} />
                {inv.reverseCharge ? (
                  <Line label="GST" value="RCM – paid by customer" />
                ) : (
                  <Line label={`GST @ ${inv.gstRate}%`} value={inr(inv.gstAmount)} />
                )}
                <div className="flex justify-between border-t border-line pt-2 text-base font-semibold">
                  <dt>Payable</dt>
                  <dd className="tabular">{inr(inv.totalAmount)}</dd>
                </div>
                {inv.status === 'APPROVED' && (
                  <>
                    <Line label="Received (incl. TDS)" value={inr(inv.amountReceived)} />
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <dt className="font-medium">Balance</dt>
                      <dd className="flex min-w-0 flex-wrap items-center justify-end gap-x-2 gap-y-1">
                        <StatusBadge map={COLLECTION_STATUS} value={inv.collectionStatus} />
                        <span className="font-semibold tabular">{inr(balance)}</span>
                      </dd>
                    </div>
                  </>
                )}
              </dl>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Bill to" />
            <CardBody>
              <dl className="grid grid-cols-2 gap-4">
                <DataItem className="col-span-2" label="Company" value={inv.customer.name} />
                <DataItem className="col-span-2" label="GSTIN" value={inv.customer.gstin} />
                <DataItem label="State" value={inv.customer.state} />
                <DataItem label="Phone" value={inv.customer.phone} />
                <DataItem className="col-span-2 break-all" label="Email" value={inv.customer.email} />
              </dl>
            </CardBody>
          </Card>

          {inv.payments.length > 0 && (
            <Card>
              <CardHeader title="Payments received" />
              <CardBody className="pt-3">
                <ul className="divide-y divide-line">
                  {inv.payments.map((p) => (
                    <li key={p.id} className="flex items-center gap-3 py-3 text-sm">
                      <div className="min-w-0 flex-1">
                        <p className="font-medium tabular">
                          {inr(p.amount)}
                          {p.tdsAmount > 0 && <span className="font-normal text-ink-soft"> + TDS {inr(p.tdsAmount)}</span>}
                        </p>
                        <p className="truncate text-xs text-ink-soft">
                          {fmtDate(p.paymentDate)} · {p.mode}
                          {p.reference && ` · ${p.reference}`}
                        </p>
                      </div>
                      {isAdmin && (
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label="Delete payment"
                          onClick={async () => {
                            if (await confirm({ title: 'Delete this payment?', confirmLabel: 'Delete', tone: 'danger' })) removePayment.mutate(p.id);
                          }}
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      )}
                    </li>
                  ))}
                </ul>
              </CardBody>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-ink-soft">{label}</dt>
      <dd className="tabular">{value}</dd>
    </div>
  );
}
