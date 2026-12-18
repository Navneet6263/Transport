'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { api } from '@/lib/api';
import { cn } from '@/lib/cn';
import { fmtDate, inr, lrLabel, round2, toInputDate, todayISO } from '@/lib/format';
import { useAction } from '@/lib/queries';
import type { ConsignmentRow, PaymentStatus, PodStatus } from '@/lib/types';

interface State {
  advance: string;
  advanceStatus: PaymentStatus;
  advancePaidOn: string;
  balanceStatus: PaymentStatus;
  balancePaidOn: string;
  podStatus: PodStatus;
  dealerPodStatus: PodStatus;
}

/** The fields the dialog needs – satisfied by both a list row and a full consignment. */
export type TransporterPaymentTarget = Pick<
  ConsignmentRow,
  | 'id'
  | 'lrNo'
  | 'extraLrNos'
  | 'consignmentDate'
  | 'fromLocation'
  | 'toLocation'
  | 'transporterPayable'
  | 'advance'
  | 'advanceStatus'
  | 'advancePaidOn'
  | 'balanceStatus'
  | 'balancePaidOn'
  | 'podStatus'
  | 'dealerPodStatus'
> & { transporter: { name: string } };

export function TransporterPaymentDialog({ row, onClose }: { row: TransporterPaymentTarget | null; onClose: () => void }) {
  const [s, setS] = useState<State | null>(null);

  useEffect(() => {
    if (row)
      setS({
        advance: String(row.advance),
        advanceStatus: row.advanceStatus,
        advancePaidOn: toInputDate(row.advancePaidOn) || todayISO(),
        balanceStatus: row.balanceStatus,
        balancePaidOn: toInputDate(row.balancePaidOn) || todayISO(),
        podStatus: row.podStatus,
        dealerPodStatus: row.dealerPodStatus,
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
          podStatus: v.podStatus,
          dealerPodStatus: v.dealerPodStatus,
        },
      }),
    { success: 'Saved', invalidate: [['consignments'], ['consignment'], ['report'], ['dashboard']], onSuccess: onClose },
  );

  if (!row || !s) return null;
  const set = (patch: Partial<State>) => setS((prev) => (prev ? { ...prev, ...patch } : prev));
  const advance = Number(s.advance || 0);
  const balance = round2(row.transporterPayable - advance);
  const advanceTooHigh = advance > row.transporterPayable;
  // Client rule: no balance payment until the transporter's original POD is in hand.
  const balanceBlocked = s.balanceStatus === 'PAID' && row.balanceStatus !== 'PAID' && s.podStatus !== 'RECEIVED';

  return (
    <Dialog
      open={!!row}
      onClose={onClose}
      title={`LR ${lrLabel(row)}`}
      description={`${row.transporter.name} · ${fmtDate(row.consignmentDate)} · ${row.fromLocation} → ${row.toLocation}`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button disabled={advanceTooHigh || balanceBlocked} loading={save.isPending} onClick={() => save.mutate(s)}>
            Save
          </Button>
        </>
      }
    >
      <div className="space-y-5 pb-2">
        <div className="grid grid-cols-3 gap-3 rounded-2xl bg-zinc-50 p-4 text-center text-sm">
          <Figure label="Total Payable" value={inr(row.transporterPayable)} />
          <Figure label="Advance" value={inr(advance)} />
          <Figure label="Balance" value={inr(balance)} />
        </div>

        <Section title="Advance">
          <Field label="Advance Amount" error={advanceTooHigh ? 'Advance cannot be more than the total payable' : undefined}>
            <Input type="number" inputMode="decimal" leading="₹" value={s.advance} invalid={advanceTooHigh} onChange={(e) => set({ advance: e.target.value })} />
          </Field>
          <PaidRow
            label="Advance Payment"
            status={s.advanceStatus}
            date={s.advancePaidOn}
            onStatus={(advanceStatus) => set({ advanceStatus })}
            onDate={(advancePaidOn) => set({ advancePaidOn })}
          />
        </Section>

        <Section title="Balance">
          <PaidRow
            label="Balance Payment"
            status={s.balanceStatus}
            date={s.balancePaidOn}
            onStatus={(balanceStatus) => set({ balanceStatus })}
            onDate={(balancePaidOn) => set({ balancePaidOn })}
          />
          {balanceBlocked && (
            <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">
              Original POD from the transporter is not received yet, so the balance cannot be marked paid.
            </p>
          )}
        </Section>

        <Section title="POD">
          <Toggle
            label="Original POD (Transporter)"
            options={[['NOT_RECEIVED', 'Not Received'], ['RECEIVED', 'Received']]}
            value={s.podStatus}
            onChange={(podStatus) => set({ podStatus: podStatus as PodStatus })}
          />
          <Toggle
            label="Dealer POD"
            options={[['NOT_RECEIVED', 'Not Received'], ['RECEIVED', 'Received']]}
            value={s.dealerPodStatus}
            onChange={(dealerPodStatus) => set({ dealerPodStatus: dealerPodStatus as PodStatus })}
          />
        </Section>
      </div>
    </Dialog>
  );
}

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <p className="text-xs text-ink-soft">{label}</p>
      <p className="mt-0.5 font-semibold tabular [overflow-wrap:anywhere]">{value}</p>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="space-y-3">
      <legend className="mb-2 text-xs font-semibold tracking-wide text-ink-soft uppercase">{title}</legend>
      {children}
    </fieldset>
  );
}

function PaidRow(props: { label: string; status: PaymentStatus; date: string; onStatus: (s: PaymentStatus) => void; onDate: (d: string) => void }) {
  return (
    <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-2">
      <Toggle label={props.label} options={[['UNPAID', 'Unpaid'], ['PAID', 'Paid']]} value={props.status} onChange={(v) => props.onStatus(v as PaymentStatus)} />
      {props.status === 'PAID' && (
        <Field label="Paid Date">
          <Input type="date" value={props.date} onChange={(e) => props.onDate(e.target.value)} />
        </Field>
      )}
    </div>
  );
}

/** Two-option segmented control – one tap instead of a dropdown. */
function Toggle({ label, options, value, onChange }: { label: string; options: Array<[string, string]>; value: string; onChange: (v: string) => void }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-[13px] font-medium capitalize">{label}</span>
      <div role="radiogroup" aria-label={label} className="grid h-11 grid-cols-2 gap-1 rounded-xl bg-black/[0.05] p-1 sm:h-10">
        {options.map(([v, text]) => (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={value === v}
            onClick={() => onChange(v)}
            className={cn(
              'rounded-lg text-sm font-medium transition-all',
              value === v ? (v === 'PAID' || v === 'RECEIVED' ? 'bg-emerald-600 text-white shadow-sm' : 'bg-white text-ink shadow-sm') : 'text-ink-soft hover:text-ink',
            )}
          >
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}
