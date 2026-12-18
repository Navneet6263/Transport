'use client';

import { IndianRupee, Truck } from 'lucide-react';
import { useState } from 'react';
import { Controller, useWatch, type UseFormReturn } from 'react-hook-form';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { Combobox } from '@/components/ui/combobox';
import { Field, FormGrid } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { PartyFormDialog } from '@/features/vendors/party-form-dialog';
import { fmtVehicle, inr, round2 } from '@/lib/format';
import { useTransporters } from '@/lib/queries';
import { asNumber, transporterTotal, type ConsignmentInput } from './schema';

type Form = UseFormReturn<ConsignmentInput>;
type AmountKey = 'srlRate' | 'extraCharges' | 'detentionCharges' | 'changeDeliveryCharges' | 'unloadingCharges';
type RemarkKey = 'srlRateRemark' | 'extraChargesRemark' | 'detentionRemark' | 'changeDeliveryRemark' | 'unloadingRemark';

const CHARGES: Array<{ amount: AmountKey; remark: RemarkKey; label: string; required?: boolean }> = [
  { amount: 'srlRate', remark: 'srlRateRemark', label: 'SRL Invoice Rate', required: true },
  { amount: 'extraCharges', remark: 'extraChargesRemark', label: 'Extra Charges' },
  { amount: 'detentionCharges', remark: 'detentionRemark', label: 'Detention Charges' },
  { amount: 'changeDeliveryCharges', remark: 'changeDeliveryRemark', label: 'Change In Delivery Charges' },
  { amount: 'unloadingCharges', remark: 'unloadingRemark', label: 'Unloading Charges' },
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
      <CardHeader title="Billing Charges" description="What we charge the Bill to Party for this consignment. Extra charges print as separate (+) lines on the invoice; their remark is printed too." icon={<IndianRupee className="size-4.5" />} />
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

type TransporterKey = 'freight' | 'transporterDetention' | 'transporterUnloading' | 'transporterExtraRun' | 'advance';
const TRANSPORTER_AMOUNTS: Array<{ key: TransporterKey; label: string; required?: boolean }> = [
  { key: 'freight', label: 'Freight', required: true },
  { key: 'transporterDetention', label: 'Detention (To Transporter)' },
  { key: 'transporterUnloading', label: 'Unloading (To Transporter)' },
  { key: 'transporterExtraRun', label: 'Extra Run (To Transporter)' },
  { key: 'advance', label: 'Advance' },
];

export function TransporterSection({ form }: { form: Form }) {
  const { register, control, formState, setValue } = form;
  const e = formState.errors;
  const { data: transporters } = useTransporters(true);
  const [adding, setAdding] = useState(false);
  const [freight, transporterDetention, transporterUnloading, transporterExtraRun, advance] = useWatch({
    control,
    name: ['freight', 'transporterDetention', 'transporterUnloading', 'transporterExtraRun', 'advance'],
  });
  const payable = transporterTotal({ freight, transporterDetention, transporterUnloading, transporterExtraRun });
  const balance = round2(payable - n(advance));

  return (
    <Card>
      <CardHeader title="Transporter & Vehicle" description="Who carries the load and what we pay them." icon={<Truck className="size-4.5" />} />
      <CardBody>
        <FormGrid cols={2}>
          <Field label="Transporter Name" htmlFor="transporterId" required error={e.transporterId?.message}>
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
          <Field label="Vehicle No." htmlFor="vehicleNo" required error={e.vehicleNo?.message}>
            <Input
              id="vehicleNo"
              className="font-mono uppercase"
              placeholder="DD/03/U/9493"
              autoComplete="off"
              invalid={!!e.vehicleNo}
              {...register('vehicleNo', { onBlur: (ev) => setValue('vehicleNo', fmtVehicle(ev.target.value)) })}
            />
          </Field>
          {TRANSPORTER_AMOUNTS.map((a) => (
            <Field key={a.key} label={a.label} htmlFor={a.key} required={a.required} error={e[a.key]?.message}>
              <Input
                id={a.key}
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0"
                leading="₹"
                className="tabular"
                invalid={!!e[a.key]}
                {...register(a.key, asNumber)}
              />
            </Field>
          ))}
        </FormGrid>
        <dl className="mt-4 grid grid-cols-2 gap-3 rounded-2xl bg-zinc-50 p-4 text-sm">
          <div>
            <dt className="text-ink-soft">Total Payable</dt>
            <dd className="mt-0.5 font-semibold tabular">{inr(payable)}</dd>
          </div>
          <div>
            <dt className="text-ink-soft">Balance</dt>
            <dd className="mt-0.5 font-semibold tabular">{inr(balance)}</dd>
          </div>
        </dl>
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
