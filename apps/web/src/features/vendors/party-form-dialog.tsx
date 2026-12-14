'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Field, FormGrid } from '@/components/ui/field';
import { Input, Select, Textarea } from '@/components/ui/input';
import { api } from '@/lib/api';
import { useAction } from '@/lib/queries';
import type { Customer, Transporter } from '@/lib/types';
import { partySchema, STATES, toPayload, type PartyKind, type PartyValues } from './party-schema';

interface Props {
  kind: PartyKind;
  open: boolean;
  onClose: () => void;
  /** Existing record to edit; omit to create. */
  party?: Transporter | Customer | null;
  onSaved?: (saved: Transporter | Customer) => void;
}

const EMPTY: PartyValues = {
  name: '', contactPerson: '', ownerName: '', phone: '', email: '', gstin: '', pan: '',
  address: '', city: '', state: '', pincode: '', bankAccountNo: '', bankIfsc: '', isActive: true,
};

export function PartyFormDialog({ kind, open, onClose, party, onSaved }: Props) {
  const isTransporter = kind === 'transporter';
  const noun = isTransporter ? 'transporter' : 'customer';
  const form = useForm<PartyValues>({ resolver: zodResolver(partySchema), defaultValues: EMPTY });
  const { register, handleSubmit, reset, formState } = form;
  const e = formState.errors;

  useEffect(() => {
    if (open) reset(party ? { ...EMPTY, ...(party as Partial<PartyValues>) } : EMPTY);
  }, [open, party, reset]);

  const save = useAction(
    (values: PartyValues) => {
      const body = toPayload(kind, values);
      const path = isTransporter ? '/transporters' : '/customers';
      return party
        ? api<Transporter | Customer>(`${path}/${party.id}`, { method: 'PUT', body })
        : api<Transporter | Customer>(path, { method: 'POST', body });
    },
    {
      success: party ? 'Changes saved' : `${isTransporter ? 'Transporter' : 'Customer'} added`,
      invalidate: [[isTransporter ? 'transporters' : 'customers'], ['consignments'], ['consignment'], ['invoice'], ['invoices']],
      onSuccess: (saved) => {
        onSaved?.(saved);
        onClose();
      },
    },
  );

  return (
    <Dialog
      open={open}
      onClose={onClose}
      size="lg"
      title={party ? `Edit ${noun}` : `New ${noun}`}
      description={isTransporter ? 'Vehicle owner / transport company we hire.' : 'Company we bill (Bill to Party).'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={handleSubmit((v) => save.mutate(v))} loading={save.isPending}>
            {party ? 'Save changes' : `Add ${noun}`}
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit((v) => save.mutate(v))} className="space-y-4 pb-2" noValidate>
        <FormGrid cols={2}>
          <Field label={isTransporter ? 'Transport name' : 'Company name'} required error={e.name?.message} className="sm:col-span-2">
            <Input invalid={!!e.name} {...register('name')} />
          </Field>
          {isTransporter ? (
            <Field label="Owner name" error={e.ownerName?.message}>
              <Input {...register('ownerName')} />
            </Field>
          ) : (
            <Field label="Contact person" error={e.contactPerson?.message}>
              <Input {...register('contactPerson')} />
            </Field>
          )}
          <Field label="Mobile no." error={e.phone?.message}>
            <Input inputMode="numeric" maxLength={10} invalid={!!e.phone} {...register('phone')} />
          </Field>
          <Field label="Email" error={e.email?.message}>
            <Input type="email" invalid={!!e.email} {...register('email')} />
          </Field>
          <Field label="GST No." error={e.gstin?.message}>
            <Input className="uppercase" maxLength={15} invalid={!!e.gstin} {...register('gstin')} />
          </Field>
          <Field label="PAN" error={e.pan?.message}>
            <Input className="uppercase" maxLength={10} invalid={!!e.pan} {...register('pan')} />
          </Field>
          <Field label="Address" error={e.address?.message} className="sm:col-span-2">
            <Textarea rows={2} {...register('address')} />
          </Field>
          <Field label="City">
            <Input {...register('city')} />
          </Field>
          <Field label="State" hint={!isTransporter ? 'Decides CGST+SGST or IGST on invoices' : undefined}>
            <Select {...register('state')}>
              <option value="">Select state</option>
              {STATES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </Select>
          </Field>
          <Field label="Pincode" error={e.pincode?.message}>
            <Input inputMode="numeric" maxLength={6} invalid={!!e.pincode} {...register('pincode')} />
          </Field>
          {isTransporter && (
            <>
              <Field label="Bank account no.">
                <Input inputMode="numeric" {...register('bankAccountNo')} />
              </Field>
              <Field label="IFSC" error={e.bankIfsc?.message}>
                <Input className="uppercase" maxLength={11} invalid={!!e.bankIfsc} {...register('bankIfsc')} />
              </Field>
            </>
          )}
        </FormGrid>
        {party && (
          <label className="flex items-center gap-2.5 text-sm">
            <input type="checkbox" className="size-4 accent-brand-600" {...register('isActive')} />
            Active (inactive {noun}s are hidden from new trips)
          </label>
        )}
        <button type="submit" hidden />
      </form>
    </Dialog>
  );
}
