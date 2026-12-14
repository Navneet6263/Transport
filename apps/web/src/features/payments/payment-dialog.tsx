'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Combobox } from '@/components/ui/combobox';
import { Dialog } from '@/components/ui/dialog';
import { Field, FormGrid } from '@/components/ui/field';
import { Input, Select } from '@/components/ui/input';
import { asNumber } from '@/features/consignments/schema';
import { api } from '@/lib/api';
import { inr, round2, todayISO } from '@/lib/format';
import { useAction } from '@/lib/queries';
import type { InvoiceRow, Paginated } from '@/lib/types';

const MODES = ['Bank Transfer', 'NEFT', 'RTGS', 'IMPS', 'UPI', 'Cheque', 'Cash'];

const schema = z.object({
  invoiceId: z.string().min(1, 'Choose an invoice'),
  paymentDate: z.string().min(1, 'Choose a date'),
  amount: z.number({ error: 'Enter the amount received' }).min(0),
  tdsAmount: z.number().min(0).optional(),
  mode: z.string().min(1),
  reference: z.string().max(60).optional(),
  note: z.string().max(300).optional(),
});
type Values = z.infer<typeof schema>;

export interface PayableInvoice {
  id: string;
  invoiceNo: string;
  totalAmount: number;
  amountReceived: number;
  customer: { name: string };
}

interface Props {
  open: boolean;
  onClose: () => void;
  /** Pre-selected invoice (from the invoice page). Without it the user picks one. */
  invoice?: PayableInvoice;
}

export function PaymentDialog({ open, onClose, invoice }: Props) {
  const { data: openInvoices } = useQuery({
    queryKey: ['invoices', 'open-for-payment'],
    queryFn: () => api<Paginated<InvoiceRow>>('/invoices', { query: { status: 'APPROVED', pageSize: 200 } }),
    enabled: open && !invoice,
    select: (d) => d.items.filter((i) => i.collectionStatus !== 'PAID'),
  });

  const form = useForm<Values>({ resolver: zodResolver(schema) });
  const { register, handleSubmit, control, reset, setValue, formState } = form;
  const e = formState.errors;

  useEffect(() => {
    if (open) reset({ invoiceId: invoice?.id ?? '', paymentDate: todayISO(), mode: 'NEFT', reference: '', note: '' });
  }, [open, invoice, reset]);

  const selectedId = useWatch({ control, name: 'invoiceId' });
  const [amount, tds] = useWatch({ control, name: ['amount', 'tdsAmount'] });
  const target = invoice ?? openInvoices?.find((i) => i.id === selectedId);
  const balance = target ? round2(target.totalAmount - target.amountReceived) : 0;
  const after = round2(balance - (amount || 0) - (tds || 0));

  const save = useAction((v: Values) => api('/payments', { method: 'POST', body: v }), {
    success: 'Payment recorded',
    invalidate: [['invoices'], ['invoice'], ['payments'], ['dashboard'], ['report']],
    onSuccess: onClose,
  });

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Record payment received"
      description={target ? `${target.invoiceNo} · ${target.customer.name}` : 'Mark money received from a customer against an invoice.'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={handleSubmit((v) => save.mutate(v))} loading={save.isPending}>
            Save payment
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit((v) => save.mutate(v))} className="space-y-4 pb-2" noValidate>
        {!invoice && (
          <Field label="SRL invoice no." required error={e.invoiceId?.message}>
            <Controller
              control={control}
              name="invoiceId"
              render={({ field }) => (
                <Combobox
                  value={field.value}
                  onChange={field.onChange}
                  placeholder="Search invoice or customer"
                  invalid={!!e.invoiceId}
                  options={(openInvoices ?? []).map((i) => ({
                    value: i.id,
                    label: i.invoiceNo,
                    hint: `${i.customer.name} · due ${inr(i.totalAmount - i.amountReceived)}`,
                  }))}
                />
              )}
            />
          </Field>
        )}

        {target && (
          <div className="flex items-center justify-between rounded-2xl bg-zinc-50 px-4 py-3 text-sm">
            <span className="text-ink-soft">Balance due</span>
            <button type="button" className="font-semibold text-brand-600 tabular" onClick={() => setValue('amount', balance, { shouldValidate: true })}>
              {inr(balance)} <span className="text-xs font-normal">(fill)</span>
            </button>
          </div>
        )}

        <FormGrid cols={2}>
          <Field label="Payment date" required error={e.paymentDate?.message}>
            <Input type="date" {...register('paymentDate')} />
          </Field>
          <Field label="Mode">
            <Select {...register('mode')}>
              {MODES.map((m) => (
                <option key={m}>{m}</option>
              ))}
            </Select>
          </Field>
          <Field label="Amount received" required error={e.amount?.message}>
            <Input type="number" inputMode="decimal" step="0.01" leading="₹" className="tabular" invalid={!!e.amount} {...register('amount', asNumber)} />
          </Field>
          <Field label="TDS deducted by customer" hint="Counts towards settling the invoice">
            <Input type="number" inputMode="decimal" step="0.01" leading="₹" className="tabular" {...register('tdsAmount', asNumber)} />
          </Field>
          <Field label="UTR / Cheque / Reference">
            <Input {...register('reference')} />
          </Field>
          <Field label="Note">
            <Input {...register('note')} />
          </Field>
        </FormGrid>

        {target && (amount || tds) ? (
          <p className={`text-sm ${after < -0.01 ? 'text-red-600' : 'text-ink-soft'}`}>
            {after < -0.01 ? `This is ${inr(-after)} more than the balance due.` : after <= 0.01 ? 'Invoice will be fully paid ✓' : `Remaining after this: ${inr(after)}`}
          </p>
        ) : null}
        <button type="submit" hidden />
      </form>
    </Dialog>
  );
}
