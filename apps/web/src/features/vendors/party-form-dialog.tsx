'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Plus, Trash2 } from 'lucide-react';
import { useEffect } from 'react';
import { useFieldArray, useForm } from 'react-hook-form';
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
  address: '', city: '', state: '', pincode: '', bankAccounts: [], isActive: true,
};

export function PartyFormDialog({ kind, open, onClose, party, onSaved }: Props) {
  const isTransporter = kind === 'transporter';
  const noun = isTransporter ? 'transporter' : 'customer';
  const form = useForm<PartyValues>({ resolver: zodResolver(partySchema), defaultValues: EMPTY });
  const { register, handleSubmit, reset, formState, control } = form;
  const e = formState.errors;
  const banks = useFieldArray({ control, name: 'bankAccounts' });

  useEffect(() => {
    if (!open) return;
    const t = party && 'bankAccounts' in party ? party.bankAccounts : [];
    reset(party ? { ...EMPTY, ...(party as Partial<PartyValues>), bankAccounts: t ?? [] } : EMPTY);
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
        </FormGrid>
        {isTransporter && (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-semibold">Bank Accounts</p>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                icon={<Plus className="size-4" />}
                disabled={banks.fields.length >= 10}
                onClick={() => banks.append({ bankName: '', accountName: '', accountNo: '', ifsc: '' })}
              >
                Add Bank Account
              </Button>
            </div>
            {banks.fields.length === 0 && <p className="text-xs text-ink-soft">No bank account added.</p>}
            {banks.fields.map((f, i) => {
              const be = e.bankAccounts?.[i];
              return (
                <div key={f.id} className="rounded-2xl border border-line p-3 sm:p-4">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-xs font-medium text-ink-soft">Account {i + 1}</span>
                    <button
                      type="button"
                      onClick={() => banks.remove(i)}
                      className="grid size-8 place-items-center rounded-lg text-ink-soft hover:bg-red-50 hover:text-red-600"
                      aria-label={`Remove account ${i + 1}`}
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                  <FormGrid cols={2}>
                    <Field label="Account Holder Name">
                      <Input {...register(`bankAccounts.${i}.accountName`)} />
                    </Field>
                    <Field label="Bank Name">
                      <Input {...register(`bankAccounts.${i}.bankName`)} />
                    </Field>
                    <Field label="Account No." required error={be?.accountNo?.message}>
                      <Input inputMode="numeric" invalid={!!be?.accountNo} {...register(`bankAccounts.${i}.accountNo`)} />
                    </Field>
                    <Field label="IFSC" error={be?.ifsc?.message}>
                      <Input className="uppercase" maxLength={11} invalid={!!be?.ifsc} {...register(`bankAccounts.${i}.ifsc`)} />
                    </Field>
                  </FormGrid>
                </div>
              );
            })}
          </div>
        )}
        {party && (
          <label className="flex items-center gap-2.5 text-sm">
            <input type="checkbox" className="size-4 accent-brand-600" {...register('isActive')} />
            Active (inactive {noun}s are hidden from new consignments)
          </label>
        )}
        <button type="submit" hidden />
      </form>
    </Dialog>
  );
}
