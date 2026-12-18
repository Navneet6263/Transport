'use client';

import { Receipt } from 'lucide-react';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { Field, FormGrid } from '@/components/ui/field';
import { Input, Select, Textarea } from '@/components/ui/input';
import { api } from '@/lib/api';
import { pick } from '@/lib/pick';
import { useAction } from '@/lib/queries';
import type { Settings } from '@/lib/types';

const FIELDS = ['invoiceNumberStyle', 'invoiceNextNumber', 'invoicePrefix', 'sacCode', 'gstRate', 'gstReverseCharge', 'invoiceTerms'] as const;
type Values = Pick<Settings, (typeof FIELDS)[number]>;

export function InvoiceSettings({ settings }: { settings: Settings }) {
  const { register, handleSubmit, reset, watch, formState } = useForm<Values>({ defaultValues: pick(settings, FIELDS) });
  useEffect(() => reset(pick(settings, FIELDS)), [settings, reset]);
  const prefix = watch('invoicePrefix');
  const style = watch('invoiceNumberStyle');

  const save = useAction(
    (v: Values) =>
      api<Settings>('/settings', {
        method: 'PUT',
        body: {
          ...pick(v, FIELDS),
          gstRate: Number(v.gstRate),
          invoiceNextNumber: Math.max(1, Math.floor(Number(v.invoiceNextNumber) || 1)),
          invoicePrefix: v.invoicePrefix.toUpperCase(),
        },
      }),
    { success: 'Invoice settings saved', invalidate: [['settings']] },
  );

  return (
    <form onSubmit={handleSubmit((v) => save.mutate(v))}>
      <Card>
        <CardHeader
          title="Invoice & GST"
          description="Changes apply to new consignments and invoices. Existing ones keep the values they were created with."
          icon={<Receipt className="size-4.5" />}
        />
        <CardBody className="space-y-5">
          <FormGrid cols={3}>
            <Field label="Invoice Number Style">
              <Select {...register('invoiceNumberStyle')}>
                <option value="SIMPLE">Running number (9168, 9169 …)</option>
                <option value="PREFIX_FY">Prefix / year (SRL/26-27/001)</option>
              </Select>
            </Field>
            {style === 'SIMPLE' ? (
              <Field label="Next Invoice Number" hint="Continue from your last paper invoice, e.g. 9168. Numbers already used are skipped.">
                <Input type="number" min="1" step="1" {...register('invoiceNextNumber', { valueAsNumber: true })} />
              </Field>
            ) : (
              <Field label="Invoice Number Prefix" hint={`Next invoices look like ${(prefix || 'SRL').toUpperCase()}/26-27/001`}>
                <Input className="uppercase" maxLength={10} {...register('invoicePrefix', { required: true })} />
              </Field>
            )}
            <Field label="SAC code" hint="996511 – Goods transport (GTA)">
              <Input {...register('sacCode')} />
            </Field>
            <Field label="GST rate (%)">
              <Input type="number" step="0.01" min="0" max="28" {...register('gstRate', { valueAsNumber: true })} />
            </Field>
          </FormGrid>

          <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-line p-4">
            <input type="checkbox" className="mt-0.5 size-4 accent-brand-600" {...register('gstReverseCharge')} />
            <span>
              <span className="block text-sm font-medium">Default GST: Reverse Charge (RCM)</span>
              <span className="mt-0.5 block text-[13px] text-ink-soft">
                GST is shown on the invoice but the customer pays it to the government – it is not added to the amount payable.
                Turn off to default to 5% GST added on the bill. Each invoice can still choose RCM or 5% while creating it.
              </span>
            </span>
          </label>

          <Field label="Terms & conditions" hint="Printed at the bottom of the invoice.">
            <Textarea rows={4} {...register('invoiceTerms')} placeholder={'Subject to Pune jurisdiction.'} />
          </Field>

          <div className="flex justify-end">
            <Button type="submit" loading={save.isPending} disabled={!formState.isDirty}>
              Save invoice settings
            </Button>
          </div>
        </CardBody>
      </Card>
    </form>
  );
}
