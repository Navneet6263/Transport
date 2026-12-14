'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Field, FormGrid } from '@/components/ui/field';
import { Input, Select } from '@/components/ui/input';
import { api } from '@/lib/api';
import { fmtDate, inr, round2, toInputDate, todayISO } from '@/lib/format';
import { useAction } from '@/lib/queries';
import type { ConsignmentRow, PaymentStatus } from '@/lib/types';

interface State {
  advance: string;
  advanceStatus: PaymentStatus;
  advancePaidOn: string;
  balanceStatus: PaymentStatus;
  balancePaidOn: string;
}

/** The fields the dialog needs – satisfied by both a list row and a full trip. */
export type TransporterPaymentTarget = Pick<
  ConsignmentRow,
  'id' | 'lrNo' | 'consignmentDate' | 'fromLocation' | 'toLocation' | 'freight' | 'advance' | 'advanceStatus' | 'advancePaidOn' | 'balanceStatus' | 'balancePaidOn'
> & { transporter: { name: string } };

export function TransporterPaymentDialog({ row, onClose }: { row: TransporterPaymentTarget | null; onClose: () => void }) {
  const [s, setS] = useState<State | null>(null);

  useEffect(() => {
    if (row)
      setS({
        advance: String(row.advance),
        advanceStatus: row.advanceStatus,
        advancePaidOn: toInputDate(row.advancePaidOn),
        balanceStatus: row.balanceStatus,
        balancePaidOn: toInputDate(row.balancePaidOn),
      });
  }, [row]);

  const save = useAction(
    (v: State) =>
      api(`/consignments/${row!.id}/transporter-payment`, {
        method: 'PATCH',
        body: {
          advance: Number(v.advance || 0),
          advanceStatus: v.advanceStatus,
          advancePaidOn: v.advanceStatus === 'PAID' ? v.advancePaidOn || todayISO() : null,
          balanceStatus: v.balanceStatus,
          balancePaidOn: v.balanceStatus === 'PAID' ? v.balancePaidOn || todayISO() : null,
        },
      }),
    { success: 'Payment updated', invalidate: [['consignments'], ['consignment'], ['report'], ['dashboard']], onSuccess: onClose },
  );

  if (!row || !s) return null;
  const set = (patch: Partial<State>) => setS((prev) => (prev ? { ...prev, ...patch } : prev));
  const balance = round2(row.freight - Number(s.advance || 0));
  const advanceTooHigh = Number(s.advance || 0) > row.freight;

  return (
    <Dialog
      open={!!row}
      onClose={onClose}
      title={`LR ${row.lrNo}`}
      description={`${row.transporter.name} · ${fmtDate(row.consignmentDate)} · ${row.fromLocation} → ${row.toLocation}`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button disabled={advanceTooHigh} loading={save.isPending} onClick={() => save.mutate(s)}>
            Save
          </Button>
        </>
      }
    >
      <div className="space-y-5 pb-2">
        <div className="grid grid-cols-3 gap-3 rounded-2xl bg-zinc-50 p-4 text-center text-sm">
          <div>
            <p className="text-xs text-ink-soft">Freight</p>
            <p className="mt-0.5 font-semibold tabular">{inr(row.freight)}</p>
          </div>
          <div>
            <p className="text-xs text-ink-soft">Advance</p>
            <p className="mt-0.5 font-semibold tabular">{inr(Number(s.advance || 0))}</p>
          </div>
          <div>
            <p className="text-xs text-ink-soft">Balance</p>
            <p className="mt-0.5 font-semibold tabular">{inr(balance)}</p>
          </div>
        </div>

        <FormGrid cols={2}>
          <Field label="Advance amount" error={advanceTooHigh ? 'Advance cannot be more than freight' : undefined}>
            <Input type="number" inputMode="decimal" leading="₹" value={s.advance} invalid={advanceTooHigh} onChange={(e) => set({ advance: e.target.value })} />
          </Field>
          <div className="hidden sm:block" />
          <Field label="Advance status">
            <Select value={s.advanceStatus} onChange={(e) => set({ advanceStatus: e.target.value as PaymentStatus })}>
              <option value="UNPAID">Unpaid</option>
              <option value="PAID">Paid</option>
            </Select>
          </Field>
          <Field label="Advance paid on">
            <Input type="date" disabled={s.advanceStatus !== 'PAID'} value={s.advancePaidOn} onChange={(e) => set({ advancePaidOn: e.target.value })} />
          </Field>
          <Field label="Balance status">
            <Select value={s.balanceStatus} onChange={(e) => set({ balanceStatus: e.target.value as PaymentStatus })}>
              <option value="UNPAID">Unpaid</option>
              <option value="PAID">Paid</option>
            </Select>
          </Field>
          <Field label="Balance paid on">
            <Input type="date" disabled={s.balanceStatus !== 'PAID'} value={s.balancePaidOn} onChange={(e) => set({ balancePaidOn: e.target.value })} />
          </Field>
        </FormGrid>
        <p className="text-xs text-ink-soft">
          POD status updates automatically when a POD is uploaded on the trip. Leave a paid date empty to use today.
        </p>
      </div>
    </Dialog>
  );
}
