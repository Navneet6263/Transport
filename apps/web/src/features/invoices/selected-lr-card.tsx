'use client';

import { useQuery } from '@tanstack/react-query';
import { ChevronDown, X } from 'lucide-react';
import { useState } from 'react';
import { StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { DataItem } from '@/components/ui/card';
import { DocumentsPanel } from '@/features/consignments/documents-panel';
import { api } from '@/lib/api';
import { cn } from '@/lib/cn';
import { fmtDate, fmtVehicle, inr, lrLabel } from '@/lib/format';
import { POD_STATUS } from '@/lib/labels';
import type { Consignment } from '@/lib/types';

/** One LR on the invoice: everything from Daily Vehicle Loaded + its document uploads. */
export function SelectedLrCard({ id, index, onRemove }: { id: string; index: number; onRemove: () => void }) {
  const [open, setOpen] = useState(false);
  const { data: c } = useQuery({ queryKey: ['consignment', id], queryFn: () => api<Consignment>(`/consignments/${id}`) });

  if (!c) return <li className="h-20 animate-pulse rounded-2xl bg-zinc-100" />;

  return (
    <li className="rounded-2xl border border-line bg-white">
      <div className="flex items-start gap-3 p-4">
        <span className="grid size-7 shrink-0 place-items-center rounded-full bg-zinc-100 text-xs font-semibold">{index + 1}</span>
        <button type="button" onClick={() => setOpen((o) => !o)} className="min-w-0 flex-1 text-left" aria-expanded={open}>
          <span className="flex flex-wrap items-center gap-2">
            <span className="font-semibold">LR {lrLabel(c)}</span>
            <StatusBadge map={POD_STATUS} value={c.podStatus} />
          </span>
          <span className="mt-0.5 block truncate text-sm text-ink-soft">
            {fmtDate(c.consignmentDate)} · {c.fromLocation} → {c.toLocation} · {fmtVehicle(c.vehicleNo)}
          </span>
          <span className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-brand-600">
            {open ? 'Hide details' : 'Details & documents'}
            <ChevronDown className={cn('size-3.5 transition-transform', open && 'rotate-180')} />
          </span>
        </button>
        <div className="shrink-0 text-right">
          <p className="font-semibold tabular">{inr(c.taxableAmount)}</p>
          <p className="text-xs text-ink-soft tabular">+ GST {inr(c.gstAmount)}</p>
        </div>
        <Button variant="ghost" size="icon" onClick={onRemove} aria-label={`Remove LR ${c.lrNo}`}>
          <X className="size-4" />
        </Button>
      </div>

      {open && (
        <div className="space-y-4 border-t border-line p-4">
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4">
            <DataItem label="Consignor" value={c.consignorName} />
            <DataItem label="Consignee" value={c.consigneeName} />
            <DataItem label="Material" value={c.materialType} />
            <DataItem label="Load" value={c.loadType} />
            <DataItem label="SRL rate" value={inr(c.srlRate)} />
            <DataItem label="Extra" value={inr(c.extraCharges)} />
            <DataItem label="Detention" value={inr(c.detentionCharges)} />
            <DataItem label="Unloading" value={inr(c.unloadingCharges)} />
            <DataItem label="Change in delivery" value={inr(c.changeDeliveryCharges)} />
            <DataItem label="Transporter" value={c.transporter.name} />
            <DataItem className="col-span-2" label="Consignor invoice no." value={c.consignorInvoiceNos.join(', ')} />
          </dl>
          <div>
            <p className="mb-2 text-[13px] font-medium">Documents (POD, mail copy, loading / unloading slip, other)</p>
            <DocumentsPanel compact consignmentId={c.id} documents={c.documents} />
          </div>
        </div>
      )}
    </li>
  );
}
