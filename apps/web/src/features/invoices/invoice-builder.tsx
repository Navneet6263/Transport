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
import { cn } from '@/lib/cn';
import { InvoicePreviewDialog } from './invoice-preview-dialog';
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
  // null = not chosen yet → the default from Settings.
  const [rcmChoice, setRcmChoice] = useState<boolean | null>(invoice?.reverseCharge ?? null);
  const [isCash, setIsCash] = useState(invoice?.isCash ?? false);
  const [preview, setPreview] = useState<Intent | null>(null);

  // Totals come from the same cached LR queries the cards use.
  const lrs = useQueries({
    queries: ids.map((id) => ({ queryKey: ['consignment', id], queryFn: () => api<Consignment>(`/consignments/${id}`) })),
  });
  const taxable = round2(lrs.reduce((a, q) => a + (q.data?.taxableAmount ?? 0), 0));
  const gst = round2(lrs.reduce((a, q) => a + (q.data?.gstAmount ?? 0), 0));
  const rcm = rcmChoice ?? settings?.gstReverseCharge ?? true;
  const gstRate = invoice?.gstRate ?? settings?.gstRate ?? 5;
  const podMissing = lrs.filter((q) => q.data?.podStatus === 'NOT_RECEIVED').length;

  const save = useAction(
    async (which: Intent) => {
      const body = { invoiceDate, consignmentIds: ids, reverseCharge: rcm, isCash };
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

  /** Every save goes through the preview first (client request). */
  function run(which: Intent) {
    if (!customerId) return void toast.error('Choose the Bill to Party first');
    if (!ids.length) return void toast.error('Add at least one LR');
    if (lrs.some((q) => !q.data)) return void toast.error('LR details are still loading – try again in a moment');
    setPreview(which);
  }

  function confirm() {
    if (!preview) return;
    setIntent(preview);
    save.mutate(preview);
  }

  function addMany(list: Array<{ id: string; customer: { id: string } }>) {
    if (!list.length) return;
    if (!customerId) setCustomerId(list[0].customer.id);
    setIds((prev) => [...prev, ...list.map((l) => l.id).filter((id) => !prev.includes(id))]);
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
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Segment
                label="GST"
                value={rcm ? 'rcm' : 'gst'}
                options={[['rcm', 'RCM (Reverse Charge)'], ['gst', `${gstRate}% GST On Bill`]]}
                onChange={(v) => setRcmChoice(v === 'rcm')}
              />
              <Segment
                label="Payment"
                value={isCash ? 'cash' : 'credit'}
                options={[['credit', 'Credit'], ['cash', 'Cash']]}
                onChange={(v) => setIsCash(v === 'cash')}
              />
            </div>
            <p className="mt-2 text-xs text-ink-soft">
              {rcm
                ? 'RCM: GST is not added – the customer pays it. The invoice says “GST is payable by the Service Receiver under RCM”.'
                : `${gstRate}% GST is added to the bill (CGST + SGST in Maharashtra, IGST outside).`}
            </p>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Add LRs" description="By LR No. or by date. One invoice can have many LRs of the same Bill to Party." />
          <CardBody>
            <LrPicker customerId={customerId} selectedIds={ids} invoiceId={invoice?.id} onAdd={addLr} onAddMany={addMany} />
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
              {rcm ? (
                <Row label="GST" value="RCM – paid by customer" muted />
              ) : (
                <Row label={`GST @ ${gstRate}%`} value={inr(gst)} />
              )}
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
                  Preview & Approve
                </Button>
              ) : (
                <Button size="lg" onClick={() => run('submit')} loading={save.isPending && intent === 'submit'}>
                  Preview & Send For Approval
                </Button>
              )}
              <Button variant="secondary" onClick={() => run('draft')} loading={save.isPending && intent === 'draft'}>
                Preview & Save Draft
              </Button>
            </div>
            {!isAdmin && <p className="mt-3 text-xs text-ink-soft">The admin checks and digitally signs the invoice before it goes to the customer.</p>}
          </CardBody>
        </Card>
      </aside>
      <InvoicePreviewDialog
        open={!!preview}
        onClose={() => setPreview(null)}
        onConfirm={confirm}
        loading={save.isPending}
        confirmLabel={preview === 'approve' ? 'Confirm & Approve' : preview === 'submit' ? 'Confirm & Send' : 'Confirm & Save Draft'}
        invoiceNo={invoice?.invoiceNo}
        invoiceDate={invoiceDate}
        customer={customers?.find((c) => c.id === customerId)}
        lrs={lrs.flatMap((q) => (q.data ? [q.data] : []))}
        rcm={rcm}
        isCash={isCash}
        gstRate={gstRate}
        settings={settings}
      />
    </div>
  );
}

function Segment(props: { label: string; value: string; options: Array<[string, string]>; onChange: (v: string) => void }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-[13px] font-medium">{props.label}</span>
      <div role="radiogroup" aria-label={props.label} className="grid h-11 grid-cols-2 gap-1 rounded-xl bg-black/[0.05] p-1 sm:h-10">
        {props.options.map(([v, text]) => (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={props.value === v}
            onClick={() => props.onChange(v)}
            className={cn('truncate rounded-lg px-2 text-sm font-medium transition-all', props.value === v ? 'bg-white text-ink shadow-sm' : 'text-ink-soft hover:text-ink')}
          >
            {text}
          </button>
        ))}
      </div>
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
