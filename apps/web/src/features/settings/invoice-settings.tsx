'use client';

import { Receipt } from 'lucide-react';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { Field, FormGrid } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { api } from '@/lib/api';
import { pick } from '@/lib/pick';
import { useAction } from '@/lib/queries';
import type { Settings } from '@/lib/types';

const FIELDS = ['invoicePrefix', 'sacCode', 'gstRate', 'gstReverseCharge', 'invoiceTerms'] as const;
type Values = Pick<Settings, (typeof FIELDS)[number]>;

export function InvoiceSettings({ settings }: { settings: Settings }) {
  const { register, handleSubmit, reset, watch, formState } = useForm<Values>({ defaultValues: pick(settings, FIELDS) });
  useEffect(() => reset(pick(settings, FIELDS)), [settings, reset]);
  const prefix = watch('invoicePrefix');

  const save = useAction(
    (v: Values) => api<Settings>('/settings', { method: 'PUT', body: { ...pick(v, FIELDS), gstRate: Number(v.gstRate), invoicePrefix: v.invoicePrefix.toUpperCase() } }),
    { success: 'Invoice settings saved', invalidate: [['settings']] },
  );

  return (
    <form onSubmit={handleSubmit((v) => save.mutate(v))}>
      <Card>
        <CardHeader
          title="Invoice & GST"
          description="Changes apply to new trips and invoices. Existing ones keep the values they were created with."
          icon={<Receipt className="size-4.5" />}
        />
        <CardBody className="space-y-5">
          <FormGrid cols={3}>
            <Field label="Invoice number prefix" hint={`Next invoices look like ${(prefix || 'SRL').toUpperCase()}/26-27/001`}>
              <Input className="uppercase" maxLength={10} {...register('invoicePrefix', { required: true })} />
            </Field>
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
              <span className="block text-sm font-medium">GST under reverse charge (RCM)</span>
              <span className="mt-0.5 block text-[13px] text-ink-soft">
                GST is shown on the invoice but the customer pays it to the government – it is not added to the amount payable.
                Turn off if you charge GST on the invoice (forward charge).
              </span>
            </span>
          </label>

          <Field label="Terms & conditions" hint="Printed at the bottom of the invoice.">
            <Textarea rows={4} {...register('invoiceTerms')} placeholder={'1. Payment due within 30 days.\n2. Subject to Lucknow jurisdiction.'} />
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
