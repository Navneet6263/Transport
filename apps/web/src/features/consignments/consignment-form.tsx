'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { useAction, useSettings } from '@/lib/queries';
import type { Consignment } from '@/lib/types';
import { ChargesSection, TransporterSection } from './charges-section';
import { PartiesSection, TripSection } from './form-sections';
import { consignmentSchema, type ConsignmentInput, type ConsignmentValues } from './schema';

interface Props {
  initial: ConsignmentInput;
  /** Present when editing. */
  id?: string;
  /** GST rate frozen on an existing LR; new LRs use the current setting. */
  gstRate?: number;
}

export function ConsignmentForm({ initial, id, gstRate }: Props) {
  const router = useRouter();
  const { data: settings } = useSettings();
  const form = useForm<ConsignmentInput, unknown, ConsignmentValues>({
    resolver: zodResolver(consignmentSchema),
    defaultValues: initial,
    mode: 'onTouched',
  });

  const save = useAction(
    (values: ConsignmentValues) =>
      id
        ? api<Consignment>(`/consignments/${id}`, { method: 'PUT', body: values })
        : api<Consignment>('/consignments', { method: 'POST', body: values }),
    {
      success: (c) => (id ? `LR ${c.lrNo} updated` : `LR ${c.lrNo} saved`),
      invalidate: [['consignments'], ['consignment'], ['dashboard'], ['materials'], ['invoices'], ['invoice'], ['report']],
      // New consignment → back to the Daily Vehicle Loaded list (client request); edits → the consignment.
      onSuccess: (c) => router.push(id ? `/consignments/${c.id}` : '/consignments'),
    },
  );

  const onSubmit = form.handleSubmit(
    (values) => save.mutate(values),
    () => {
      // Scroll to the first error so it is visible on phones.
      requestAnimationFrame(() => document.querySelector('[aria-invalid="true"]')?.scrollIntoView({ behavior: 'smooth', block: 'center' }));
    },
  );

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5">
      <TripSection form={form} />
      <PartiesSection form={form} />
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <ChargesSection form={form} gstRate={gstRate ?? settings?.gstRate ?? 5} />
        <TransporterSection form={form} />
      </div>

      {/* Sticky action bar – always reachable on phones (sits above the tab bar). */}
      <div className="sticky bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-20 -mx-4 border-t border-line bg-canvas/85 px-4 py-3 backdrop-blur-xl sm:mx-0 sm:rounded-2xl sm:border lg:bottom-4">
        <div className="flex items-center justify-end gap-2">
          <Button variant="secondary" onClick={() => router.back()}>
            Cancel
          </Button>
          <Button type="submit" loading={save.isPending} className="min-w-32">
            {id ? 'Save Changes' : 'Save Consignment'}
          </Button>
        </div>
      </div>
    </form>
  );
}
