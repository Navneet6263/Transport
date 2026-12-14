'use client';

import { useQueries } from '@tanstack/react-query';
import { FileText } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { Combobox } from '@/components/ui/combobox';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { EmptyState } from '@/components/ui/page-header';
import { api } from '@/lib/api';
import { inr, round2, todayISO } from '@/lib/format';
import { useAction, useCustomers, useSettings } from '@/lib/queries';
import type { Consignment, InvoiceDetail } from '@/lib/types';
import { useMe } from '@/lib/use-me';
import { LrPicker } from './lr-picker';
import { SelectedLrCard } from './selected-lr-card';

interface Props {
  invoice?: InvoiceDetail;
  initialCustomerId?: string;
  initialLrIds?: string[];
}

type Intent = 'draft' | 'submit' | 'approve';

export function InvoiceBuilder({ invoice, initialCustomerId = '', initialLrIds = [] }: Props) {
  const router = useRouter();
  const { isAdmin } = useMe();
  const { data: customers } = useCustomers();
  const { data: settings } = useSettings();
  const [customerId, setCustomerId] = useState(invoice?.customer.id ?? initialCustomerId);
  const [invoiceDate, setInvoiceDate] = useState(invoice?.invoiceDate.slice(0, 10) ?? todayISO());
  const [ids, setIds] = useState<string[]>(invoice?.items.map((i) => i.consignment.id) ?? initialLrIds);
  const [intent, setIntent] = useState<Intent>('draft');

  // Totals come from the same cached LR queries the cards use.
  const lrs = useQueries({
    queries: ids.map((id) => ({ queryKey: ['consignment', id], queryFn: () => api<Consignment>(`/consignments/${id}`) })),
  });
  const taxable = round2(lrs.reduce((a, q) => a + (q.data?.taxableAmount ?? 0), 0));
  const gst = round2(lrs.reduce((a, q) => a + (q.data?.gstAmount ?? 0), 0));
  const rcm = invoice?.reverseCharge ?? settings?.gstReverseCharge ?? false;
  const podMissing = lrs.filter((q) => q.data?.podStatus === 'NOT_RECEIVED').length;

  const save = useAction(
    async (which: Intent) => {
      const body = { invoiceDate, consignmentIds: ids };
      const saved = invoice
        ? await api<InvoiceDetail>(`/invoices/${invoice.id}`, { method: 'PUT', body })
        : await api<InvoiceDetail>('/invoices', { method: 'POST', body });
      if (which === 'submit') await api(`/invoices/${saved.id}/submit`, { method: 'POST' });
      if (which === 'approve') await api(`/invoices/${saved.id}/approve`, { method: 'POST' });
      return saved;
    },
    {
      success: (s) => `Invoice ${s.invoiceNo} ${intent === 'approve' ? 'approved' : intent === 'submit' ? 'sent for approval' : 'saved'}`,
      invalidate: [['invoices'], ['invoice'], ['consignments'], ['consignment'], ['uninvoiced'], ['dashboard']],
      onSuccess: (s) => router.push(`/invoices/${s.id}`),
    },
  );

  function run(which: Intent) {
    if (!customerId) return void toast.error('Choose the Bill to Party first');
    if (!ids.length) return void toast.error('Add at least one LR');
    setIntent(which);
    save.mutate(which);
  }

  function addLr(lr: { id: string; customer: { id: string } }) {
    if (!customerId) setCustomerId(lr.customer.id);
    setIds((prev) => (prev.includes(lr.id) ? prev : [...prev, lr.id]));
  }

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="space-y-5">
        <Card>
          <CardHeader title="Invoice details" />
          <CardBody>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Bill to party" required hint={invoice ? 'Cannot be changed on an existing invoice' : undefined}>
                <Combobox
                  value={customerId}
                  disabled={!!invoice || ids.length > 0}
                  onChange={(v) => {
                    setCustomerId(v);
                    setIds([]);
                  }}
                  placeholder="Search customer"
                  options={(customers ?? []).map((c) => ({ value: c.id, label: c.name, hint: c.gstin }))}
                />
              </Field>
              <Field label="Invoice date" required>
                <Input type="date" value={invoiceDate} onChange={(e) => setInvoiceDate(e.target.value)} />
              </Field>
            </div>
            {!invoice && ids.length > 0 && (
              <p className="mt-2 text-xs text-ink-soft">Remove all LRs to change the Bill to Party.</p>
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Add LRs" description="All LRs on one invoice must have the same Bill to Party." />
          <CardBody>
            <LrPicker customerId={customerId} selectedIds={ids} invoiceId={invoice?.id} onAdd={addLr} />
          </CardBody>
        </Card>

        <Card>
          <CardHeader title={`LRs on this invoice (${ids.length})`} description="Open an LR to see its details and upload POD / slips." />
          <CardBody>
            {ids.length === 0 ? (
              <EmptyState icon={<FileText className="size-5" />} title="No LRs added" description="Type an LR number above or pick from the list." />
            ) : (
              <ul className="space-y-3">
                {ids.map((id, i) => (
                  <SelectedLrCard key={id} id={id} index={i} onRemove={() => setIds((prev) => prev.filter((x) => x !== id))} />
                ))}
              </ul>
            )}
          </CardBody>
        </Card>
      </div>

      <aside className="lg:sticky lg:top-6 lg:self-start">
        <Card>
          <CardHeader title="Summary" description={invoice ? invoice.invoiceNo : 'Invoice number is given on save'} />
          <CardBody>
            <dl className="space-y-2 text-sm">
              <Row label="LRs" value={String(ids.length)} />
              <Row label="Taxable value" value={inr(taxable)} />
              <Row label={`GST @ ${invoice?.gstRate ?? settings?.gstRate ?? 5}%`} value={inr(gst)} />
              {rcm && <Row label="GST under RCM (paid by customer)" value={`− ${inr(gst)}`} muted />}
              <div className="flex justify-between border-t border-line pt-3 text-lg font-semibold">
                <dt>Payable</dt>
                <dd className="tabular">{inr(rcm ? taxable : taxable + gst)}</dd>
              </div>
            </dl>
            {podMissing > 0 && (
              <p className="mt-4 rounded-xl bg-amber-50 px-3 py-2.5 text-xs text-amber-800">
                POD not uploaded for {podMissing} LR{podMissing > 1 ? 's' : ''}. You can still save.
              </p>
            )}
            <div className="mt-5 flex flex-col gap-2">
              {isAdmin ? (
                <Button size="lg" onClick={() => run('approve')} loading={save.isPending && intent === 'approve'}>
                  Save & approve
                </Button>
              ) : (
                <Button size="lg" onClick={() => run('submit')} loading={save.isPending && intent === 'submit'}>
                  Save & send for approval
                </Button>
              )}
              <Button variant="secondary" onClick={() => run('draft')} loading={save.isPending && intent === 'draft'}>
                Save as draft
              </Button>
            </div>
            {!isAdmin && <p className="mt-3 text-xs text-ink-soft">The admin checks and digitally signs the invoice before it goes to the customer.</p>}
          </CardBody>
        </Card>
      </aside>
    </div>
  );
}

function Row({ label, value, muted }: { label: string; value: string; muted?: boolean }) {
  return (
    <div className={`flex justify-between gap-3 ${muted ? 'text-ink-soft' : ''}`}>
      <dt className={muted ? '' : 'text-ink-soft'}>{label}</dt>
      <dd className="tabular">{value}</dd>
    </div>
  );
}
