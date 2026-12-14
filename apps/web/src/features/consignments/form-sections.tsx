'use client';

import { useState } from 'react';
import { Controller, type UseFormReturn } from 'react-hook-form';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { Combobox } from '@/components/ui/combobox';
import { Field, FormGrid } from '@/components/ui/field';
import { Input, Select } from '@/components/ui/input';
import { TagInput } from '@/components/ui/tag-input';
import { PartyFormDialog } from '@/features/vendors/party-form-dialog';
import { useCustomers, useLoadTypes, useMaterials } from '@/lib/queries';
import { MapPin, Users } from 'lucide-react';
import type { ConsignmentInput } from './schema';

type Form = UseFormReturn<ConsignmentInput>;

export function TripSection({ form }: { form: Form }) {
  const { register, control, formState } = form;
  const e = formState.errors;
  const { data: materials } = useMaterials();
  const { data: loadTypes } = useLoadTypes();

  return (
    <Card>
      <CardHeader title="Trip details" description="Where the vehicle is going and what it carries." icon={<MapPin className="size-4.5" />} />
      <CardBody>
        <FormGrid>
          <Field label="Consignment date" htmlFor="consignmentDate" required error={e.consignmentDate?.message}>
            <Input id="consignmentDate" type="date" invalid={!!e.consignmentDate} {...register('consignmentDate')} />
          </Field>
          <Field label="SRL LR No." htmlFor="lrNo" required error={e.lrNo?.message}>
            <Input id="lrNo" className="uppercase" autoComplete="off" invalid={!!e.lrNo} {...register('lrNo')} />
          </Field>
          <Field label="Type of load" htmlFor="loadType" required error={e.loadType?.message}>
            <Select id="loadType" invalid={!!e.loadType} {...register('loadType')}>
              <option value="">Select load type</option>
              {loadTypes?.map((l) => (
                <option key={l.id}>{l.name}</option>
              ))}
            </Select>
          </Field>
          <Field label="From" htmlFor="fromLocation" required error={e.fromLocation?.message}>
            <Input id="fromLocation" invalid={!!e.fromLocation} {...register('fromLocation')} />
          </Field>
          <Field label="To" htmlFor="toLocation" required error={e.toLocation?.message}>
            <Input id="toLocation" invalid={!!e.toLocation} {...register('toLocation')} />
          </Field>
          <Field label="Actual destination" htmlFor="actualDestination">
            <Input id="actualDestination" {...register('actualDestination')} />
          </Field>
          <Field
            label="Type of material"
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
                  placeholder="e.g. Steel coils"
                  options={(materials ?? []).map((m) => ({ value: m.name, label: m.name }))}
                />
              )}
            />
          </Field>
          <Field label="Extra remark" htmlFor="extraRemark" className="lg:col-span-2">
            <Input id="extraRemark" {...register('extraRemark')} />
          </Field>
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
      <CardHeader title="Consignor, consignee & billing party" icon={<Users className="size-4.5" />} />
      <CardBody>
        <FormGrid cols={2}>
          <Field label="Consignor name" htmlFor="consignorName" required error={e.consignorName?.message}>
            <Input id="consignorName" invalid={!!e.consignorName} {...register('consignorName')} />
          </Field>
          <Field label="Consignee name" htmlFor="consigneeName" required error={e.consigneeName?.message}>
            <Input id="consigneeName" invalid={!!e.consigneeName} {...register('consigneeName')} />
          </Field>
          <Field
            label="Consignor invoice no."
            htmlFor="consignorInvoiceNos"
            error={e.consignorInvoiceNos?.message}
            hint="Press Enter after each number. Up to 10."
          >
            <Controller
              control={control}
              name="consignorInvoiceNos"
              render={({ field }) => (
                <TagInput id="consignorInvoiceNos" value={field.value} onChange={field.onChange} placeholder="Type & press Enter" />
              )}
            />
          </Field>
          <Field label="Bill to party" htmlFor="customerId" required error={e.customerId?.message}>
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
