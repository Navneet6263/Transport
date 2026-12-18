'use client';

import { useState } from 'react';
import { Controller, useWatch, type UseFormReturn } from 'react-hook-form';
import { MapPin, Plus, Users } from 'lucide-react';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { Combobox } from '@/components/ui/combobox';
import { Field, FormGrid } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { TagInput } from '@/components/ui/tag-input';
import { PartyFormDialog } from '@/features/vendors/party-form-dialog';
import { useCustomers, useLoadTypes, useMaterials } from '@/lib/queries';
import type { ConsignmentInput } from './schema';

type Form = UseFormReturn<ConsignmentInput>;

/** Field order follows the client's "Daily Vehicle Loaded" sheet. */
export function TripSection({ form }: { form: Form }) {
  const { register, control, formState } = form;
  const e = formState.errors;
  const { data: materials } = useMaterials();
  const { data: loadTypes } = useLoadTypes();
  const extraLrNos = useWatch({ control, name: 'extraLrNos' });
  const [showExtraLr, setShowExtraLr] = useState(false);

  return (
    <Card>
      <CardHeader title="Consignment Details" description="Where the vehicle is going and what it carries." icon={<MapPin className="size-4.5" />} />
      <CardBody>
        <FormGrid>
          <Field label="Consignment Date" htmlFor="consignmentDate" required error={e.consignmentDate?.message}>
            <Input id="consignmentDate" type="date" invalid={!!e.consignmentDate} {...register('consignmentDate')} />
          </Field>
          <Field label="From" htmlFor="fromLocation" required error={e.fromLocation?.message}>
            <Input id="fromLocation" invalid={!!e.fromLocation} {...register('fromLocation')} />
          </Field>
          <Field label="To" htmlFor="toLocation" required error={e.toLocation?.message}>
            <Input id="toLocation" invalid={!!e.toLocation} {...register('toLocation')} />
          </Field>
          <Field label="Actual Destination" htmlFor="actualDestination">
            <Input id="actualDestination" {...register('actualDestination')} />
          </Field>
          <Field
            label="Type of Material"
            htmlFor="materialType"
            required
            error={e.materialType?.message}
            hint="Type a new one – it is remembered for next time."
          >
            <Controller
              control={control}
              name="materialType"
              render={({ field }) => (
                <Combobox
                  id="materialType"
                  creatable
                  value={field.value}
                  onChange={field.onChange}
                  invalid={!!e.materialType}
                  placeholder="e.g. Forklift"
                  options={(materials ?? []).map((m) => ({ value: m.name, label: m.name }))}
                />
              )}
            />
          </Field>
          <Field label="Type of Load" htmlFor="loadType" required error={e.loadType?.message} hint="Pick one, or type a new type (e.g. Canter).">
            <Controller
              control={control}
              name="loadType"
              render={({ field }) => (
                <Combobox
                  id="loadType"
                  creatable
                  value={field.value}
                  onChange={field.onChange}
                  invalid={!!e.loadType}
                  placeholder="Select or type"
                  options={(loadTypes ?? []).map((l) => ({ value: l.name, label: l.name }))}
                />
              )}
            />
          </Field>
          <Field label="Extra Remark" htmlFor="extraRemark" className="lg:col-span-2">
            <Input id="extraRemark" {...register('extraRemark')} />
          </Field>
          <Field label="SRL LR No." htmlFor="lrNo" required error={e.lrNo?.message}>
            <Input id="lrNo" className="uppercase" autoComplete="off" invalid={!!e.lrNo} {...register('lrNo')} />
            {!showExtraLr && !extraLrNos?.length && (
              <button type="button" onClick={() => setShowExtraLr(true)} className="-ml-2 mt-1 inline-flex min-h-9 items-center gap-1 self-start rounded-lg px-2 text-sm font-medium text-brand-600 hover:bg-brand-50">
                <Plus className="size-3.5" /> Add Another LR No.
              </button>
            )}
          </Field>
          {(showExtraLr || !!extraLrNos?.length) && (
            <Field
              label="More SRL LR No."
              htmlFor="extraLrNos"
              error={e.extraLrNos?.message}
              hint="Only when one vehicle carries more than one LR."
              className="sm:col-span-2 lg:col-span-3"
            >
              <Controller
                control={control}
                name="extraLrNos"
                render={({ field }) => (
                  <TagInput id="extraLrNos" upper max={5} value={field.value} onChange={field.onChange} addLabel="Add LR No." placeholder="Second LR No." />
                )}
              />
            </Field>
          )}
        </FormGrid>
      </CardBody>
    </Card>
  );
}

export function PartiesSection({ form }: { form: Form }) {
  const { register, control, formState, setValue } = form;
  const e = formState.errors;
  const { data: customers } = useCustomers(true);
  const [adding, setAdding] = useState(false);

  return (
    <Card>
      <CardHeader title="Consignor, Consignee & Bill To Party" icon={<Users className="size-4.5" />} />
      <CardBody>
        <FormGrid cols={2}>
          <Field label="Consignor Name" htmlFor="consignorName" required error={e.consignorName?.message}>
            <Input id="consignorName" invalid={!!e.consignorName} {...register('consignorName')} />
          </Field>
          <Field label="Consignee Name" htmlFor="consigneeName" required error={e.consigneeName?.message}>
            <Input id="consigneeName" invalid={!!e.consigneeName} {...register('consigneeName')} />
          </Field>
          <Field label="Consignor Invoice No." htmlFor="consignorInvoiceNos" error={e.consignorInvoiceNos?.message} hint="Up to 10 numbers.">
            <Controller
              control={control}
              name="consignorInvoiceNos"
              render={({ field }) => (
                <TagInput id="consignorInvoiceNos" value={field.value} onChange={field.onChange} addLabel="Add Invoice No." placeholder="Invoice no." />
              )}
            />
          </Field>
          <Field label="Bill To Party" htmlFor="customerId" required error={e.customerId?.message}>
            <Controller
              control={control}
              name="customerId"
              render={({ field }) => (
                <Combobox
                  id="customerId"
                  value={field.value}
                  onChange={field.onChange}
                  invalid={!!e.customerId}
                  placeholder="Search customer"
                  options={(customers ?? []).map((c) => ({ value: c.id, label: c.name, hint: [c.city, c.gstin].filter(Boolean).join(' · ') }))}
                  footerAction={{ label: 'Add new customer', onClick: () => setAdding(true) }}
                />
              )}
            />
          </Field>
          <Field
            label="Internal No. (Customer Billing No.)"
            htmlFor="internalNo"
            error={e.internalNo?.message}
            hint="e.g. KION billing no. – printed on the invoice as “Internal No.”"
          >
            <Input id="internalNo" inputMode="numeric" autoComplete="off" {...register('internalNo')} />
          </Field>
          <Field
            label="Line On Invoice"
            htmlFor="invoiceNote"
            error={e.invoiceNote?.message}
            hint="Printed under this LR on the invoice. One per line, e.g. E 30 Machine (FTL)."
          >
            <Textarea id="invoiceNote" rows={2} placeholder={'E 30 Machine (FTL)\nMail for rate'} {...register('invoiceNote')} />
          </Field>
        </FormGrid>
      </CardBody>
      <PartyFormDialog
        kind="customer"
        open={adding}
        onClose={() => setAdding(false)}
        onSaved={(c) => setValue('customerId', c.id, { shouldValidate: true })}
      />
    </Card>
  );
}
