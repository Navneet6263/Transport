'use client';

import { IndianRupee, Truck } from 'lucide-react';
import { useState } from 'react';
import { Controller, useWatch, type UseFormReturn } from 'react-hook-form';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { Combobox } from '@/components/ui/combobox';
import { Field, FormGrid } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { PartyFormDialog } from '@/features/vendors/party-form-dialog';
import { inr, round2 } from '@/lib/format';
import { useTransporters } from '@/lib/queries';
import { asNumber, type ConsignmentInput } from './schema';

type Form = UseFormReturn<ConsignmentInput>;
type AmountKey = 'srlRate' | 'extraCharges' | 'detentionCharges' | 'changeDeliveryCharges' | 'unloadingCharges';
type RemarkKey = 'srlRateRemark' | 'extraChargesRemark' | 'detentionRemark' | 'changeDeliveryRemark' | 'unloadingRemark';

const CHARGES: Array<{ amount: AmountKey; remark: RemarkKey; label: string; required?: boolean }> = [
  { amount: 'srlRate', remark: 'srlRateRemark', label: 'SRL invoice rate', required: true },
  { amount: 'extraCharges', remark: 'extraChargesRemark', label: 'Extra charges' },
  { amount: 'detentionCharges', remark: 'detentionRemark', label: 'Detention charges' },
  { amount: 'changeDeliveryCharges', remark: 'changeDeliveryRemark', label: 'Change in delivery charges' },
  { amount: 'unloadingCharges', remark: 'unloadingRemark', label: 'Unloading charges' },
];

const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);

export function ChargesSection({ form, gstRate }: { form: Form; gstRate: number }) {
  const { register, control, formState } = form;
  const e = formState.errors;
  const values = useWatch({ control, name: CHARGES.map((c) => c.amount) });
  const taxable = round2(values.reduce<number>((a, v) => a + n(v), 0));
  const gst = round2((taxable * gstRate) / 100);

  return (
    <Card>
      <CardHeader title="Billing charges" description="What we charge the Bill to Party for this trip." icon={<IndianRupee className="size-4.5" />} />
      <CardBody className="space-y-3">
        {CHARGES.map((c) => (
          <div key={c.amount} className="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] sm:gap-4">
            <Field label={c.label} htmlFor={c.amount} required={c.required} error={e[c.amount]?.message}>
              <Input
                id={c.amount}
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0"
                leading="₹"
                className="tabular"
                invalid={!!e[c.amount]}
                {...register(c.amount, asNumber)}
              />
            </Field>
            <Field label="Remark" htmlFor={c.remark} className="sm:[&>label]:invisible">
              <Input id={c.remark} placeholder="Optional remark" {...register(c.remark)} />
            </Field>
          </div>
        ))}

        <dl className="mt-2 space-y-2 rounded-2xl bg-zinc-50 p-4 text-sm">
          <div className="flex justify-between">
            <dt className="text-ink-soft">Taxable value</dt>
            <dd className="tabular">{inr(taxable)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-ink-soft">GST @ {gstRate}%</dt>
            <dd className="tabular">{inr(gst)}</dd>
          </div>
          <div className="flex justify-between border-t border-line pt-2 text-base font-semibold">
            <dt>Total</dt>
            <dd className="tabular">{inr(taxable + gst)}</dd>
          </div>
        </dl>
      </CardBody>
    </Card>
  );
}

export function TransporterSection({ form }: { form: Form }) {
  const { register, control, formState, setValue } = form;
  const e = formState.errors;
  const { data: transporters } = useTransporters(true);
  const [adding, setAdding] = useState(false);
  const [freight, advance] = useWatch({ control, name: ['freight', 'advance'] });
  const balance = round2(n(freight) - n(advance));

  return (
    <Card>
      <CardHeader title="Transporter & vehicle" description="Who carries the load and what we pay them." icon={<Truck className="size-4.5" />} />
      <CardBody>
        <FormGrid>
          <Field label="Transporter name" htmlFor="transporterId" required error={e.transporterId?.message}>
            <Controller
              control={control}
              name="transporterId"
              render={({ field }) => (
                <Combobox
                  id="transporterId"
                  value={field.value}
                  onChange={field.onChange}
                  invalid={!!e.transporterId}
                  placeholder="Search transporter"
                  options={(transporters ?? []).map((t) => ({ value: t.id, label: t.name, hint: [t.ownerName, t.phone].filter(Boolean).join(' · ') }))}
                  footerAction={{ label: 'Add new transporter', onClick: () => setAdding(true) }}
                />
              )}
            />
          </Field>
          <Field label="Vehicle no." htmlFor="vehicleNo" required error={e.vehicleNo?.message}>
            <Input id="vehicleNo" className="font-mono uppercase" placeholder="UP32AB1234" invalid={!!e.vehicleNo} {...register('vehicleNo')} />
          </Field>
          <div className="hidden lg:block" />
          <Field label="Freight" htmlFor="freight" required error={e.freight?.message}>
            <Input id="freight" type="number" inputMode="decimal" step="0.01" leading="₹" className="tabular" invalid={!!e.freight} {...register('freight', asNumber)} />
          </Field>
          <Field label="Advance" htmlFor="advance" error={e.advance?.message}>
            <Input id="advance" type="number" inputMode="decimal" step="0.01" leading="₹" className="tabular" invalid={!!e.advance} {...register('advance', asNumber)} />
          </Field>
          <div className="flex flex-col gap-1.5">
            <span className="text-[13px] font-medium">Balance</span>
            <div className="flex h-11 items-center rounded-xl bg-zinc-50 px-3.5 text-[15px] font-semibold tabular sm:h-10 sm:text-sm">
              {inr(balance)}
            </div>
          </div>
        </FormGrid>
      </CardBody>
      <PartyFormDialog
        kind="transporter"
        open={adding}
        onClose={() => setAdding(false)}
        onSaved={(t) => setValue('transporterId', t.id, { shouldValidate: true })}
      />
    </Card>
  );
}
