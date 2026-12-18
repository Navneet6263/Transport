'use client';

import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { Building2, Landmark } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { Field, FormGrid } from '@/components/ui/field';
import { Input, Select, Textarea } from '@/components/ui/input';
import { STATES } from '@/features/vendors/party-schema';
import { api } from '@/lib/api';
import { pick } from '@/lib/pick';
import { useAction } from '@/lib/queries';
import type { Settings } from '@/lib/types';

const FIELDS = [
  'companyName', 'address', 'city', 'state', 'pincode', 'phone', 'email', 'website', 'tagline', 'gstin', 'pan',
  'bankName', 'bankAccountNo', 'bankIfsc', 'bankBranch',
] as const;
type Values = Pick<Settings, (typeof FIELDS)[number]>;

export function CompanyForm({ settings }: { settings: Settings }) {
  const { register, handleSubmit, reset, formState } = useForm<Values>({ defaultValues: pick(settings, FIELDS) });
  useEffect(() => reset(pick(settings, FIELDS)), [settings, reset]);

  const save = useAction((v: Values) => api<Settings>('/settings', { method: 'PUT', body: pick(v, FIELDS) }), {
    success: 'Company details saved',
    invalidate: [['settings']],
  });

  return (
    <form onSubmit={handleSubmit((v) => save.mutate(v))} className="space-y-5">
      <Card>
        <CardHeader title="Company" description="Printed at the top of every invoice." icon={<Building2 className="size-4.5" />} />
        <CardBody>
          <FormGrid>
            <Field label="Company name" className="lg:col-span-2">
              <Input {...register('companyName', { required: true })} />
            </Field>
            <Field label="Phone">
              <Input {...register('phone')} />
            </Field>
            <Field label="Address" className="sm:col-span-2 lg:col-span-3">
              <Textarea rows={2} {...register('address')} />
            </Field>
            <Field label="City">
              <Input {...register('city')} />
            </Field>
            <Field label="State" hint="Used to decide CGST+SGST vs IGST">
              <Select {...register('state')}>
                <option value="">Select state</option>
                {STATES.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </Select>
            </Field>
            <Field label="Pincode">
              <Input inputMode="numeric" maxLength={6} {...register('pincode')} />
            </Field>
            <Field label="Email">
              <Input type="email" {...register('email')} />
            </Field>
            <Field label="Website">
              <Input placeholder="www.srllogistics.org" {...register('website')} />
            </Field>
            <Field label="Tagline" hint="Printed under an uploaded logo. The built-in SRL logo already includes it.">
              <Input placeholder="Logistical Solution to Move" {...register('tagline')} />
            </Field>
            <Field label="GSTIN">
              <Input className="uppercase" maxLength={15} {...register('gstin')} />
            </Field>
            <Field label="PAN">
              <Input className="uppercase" maxLength={10} {...register('pan')} />
            </Field>
          </FormGrid>
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Bank details" description="Shown on the invoice for customer payments." icon={<Landmark className="size-4.5" />} />
        <CardBody>
          <FormGrid cols={4}>
            <Field label="Bank name">
              <Input {...register('bankName')} />
            </Field>
            <Field label="Account no.">
              <Input inputMode="numeric" {...register('bankAccountNo')} />
            </Field>
            <Field label="IFSC">
              <Input className="uppercase" maxLength={11} {...register('bankIfsc')} />
            </Field>
            <Field label="Branch">
              <Input {...register('bankBranch')} />
            </Field>
          </FormGrid>
        </CardBody>
      </Card>

      <div className="flex justify-end">
        <Button type="submit" loading={save.isPending} disabled={!formState.isDirty}>
          Save company details
        </Button>
      </div>
    </form>
  );
}
