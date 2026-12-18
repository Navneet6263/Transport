'use client';

import { useQuery } from '@tanstack/react-query';
import { ListPlus, Plus, Search } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ApiError, api } from '@/lib/api';
import { cn } from '@/lib/cn';
import { fmtDate, fmtVehicle, inr, lrLabel } from '@/lib/format';
import type { Consignment, ConsignmentRow } from '@/lib/types';

interface Props {
  customerId: string;
  selectedIds: string[];
  /** Id of the invoice being edited – its own LRs are not "taken". */
  invoiceId?: string;
  onAdd: (lr: ConsignmentRow | Consignment) => void;
  /** Add several LRs at once ("Add all" for a date range). */
  onAddMany: (lrs: ConsignmentRow[]) => void;
}

/**
 * Two ways to add LRs (client: "by LR No. or by date"):
 *  1. Type an SRL LR No. → details load automatically.
 *  2. Pick a date range → this party's LRs not invoiced yet in that range; add one or all.
 */
export function LrPicker({ customerId, selectedIds, invoiceId, onAdd, onAddMany }: Props) {
  const [lrNo, setLrNo] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [error, setError] = useState('');
  const [looking, setLooking] = useState(false);

  const { data: open } = useQuery({
    queryKey: ['uninvoiced', customerId],
    queryFn: () => api<ConsignmentRow[]>(`/invoices/uninvoiced/${customerId}`),
    enabled: !!customerId,
  });
  const day = (iso: string) => iso.slice(0, 10);
  const available = (open ?? []).filter(
    (c) => !selectedIds.includes(c.id) && (!from || day(c.consignmentDate) >= from) && (!to || day(c.consignmentDate) <= to),
  );

  async function lookup() {
    const value = lrNo.trim();
    if (!value) return;
    setError('');
    setLooking(true);
    try {
      const lr = await api<Consignment>(`/consignments/by-lr/${encodeURIComponent(value)}`);
      if (selectedIds.includes(lr.id)) setError(`LR ${lr.lrNo} is already added`);
      else if (customerId && lr.customerId !== customerId) setError(`LR ${lr.lrNo} belongs to ${lr.customer.name}, not this Bill to Party`);
      else if (lr.invoice && lr.invoice.id !== invoiceId) setError(`LR ${lr.lrNo} is already on invoice ${lr.invoice.invoiceNo}`);
      else {
        onAdd(lr);
        setLrNo('');
      }
    } catch (e) {
      setError(e instanceof ApiError && e.status === 404 ? `No LR found with number ${value}` : 'Could not look up the LR');
    } finally {
      setLooking(false);
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <label htmlFor="lr-lookup" className="text-[13px] font-medium">
          1 · Add By SRL LR No.
        </label>
        <div className="mt-1.5 flex gap-2">
          <div className="flex-1">
            <Input
              id="lr-lookup"
              value={lrNo}
              onChange={(e) => setLrNo(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void lookup();
                }
              }}
              className="uppercase placeholder:normal-case"
              placeholder="e.g. 14595, then Enter"
              invalid={!!error}
            />
          </div>
          <Button variant="secondary" onClick={lookup} loading={looking} icon={<Search className="size-4" />}>
            Find
          </Button>
        </div>
        {error && <p className="mt-1.5 text-xs text-red-600">{error}</p>}
      </div>

      {customerId && (
        <div className="@container">
          <p className="mb-2 text-[13px] font-medium">2 · Or Add By Date</p>
          {/* Sized by the card, not the viewport – the picker sits in a narrow column on laptops. */}
          <div className="mb-2 grid grid-cols-2 gap-2 @md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
            <Input type="date" aria-label="LR date from" className="min-w-0" value={from} onChange={(e) => setFrom(e.target.value)} />
            <Input type="date" aria-label="LR date to" className="min-w-0" value={to} onChange={(e) => setTo(e.target.value)} />
            <Button variant="secondary" className="col-span-2 @md:col-span-1" disabled={!available.length} onClick={() => onAddMany(available)} icon={<ListPlus className="size-4" />}>
              Add All ({available.length})
            </Button>
          </div>
          <p className="mb-2 text-xs text-ink-soft">Not yet invoiced for this party{from || to ? ' in these dates' : ''}: {available.length}</p>
          {available.length === 0 ? (
            <p className="rounded-xl bg-zinc-50 px-4 py-3 text-sm text-ink-soft">
              {from || to ? 'No un-invoiced LRs in these dates.' : 'All LRs of this party are already invoiced.'}
            </p>
          ) : (
            <ul className="max-h-72 divide-y divide-line overflow-y-auto rounded-xl border border-line">
              {available.map((c) => (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => onAdd(c)}
                    className={cn('flex w-full items-center gap-3 px-4 py-3 text-left text-sm hover:bg-zinc-50')}
                  >
                    <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-600">
                      <Plus className="size-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium">{lrLabel(c)}</span>
                      <span className="block truncate text-xs text-ink-soft">
                        {fmtDate(c.consignmentDate)} · {c.fromLocation} → {c.toLocation} · {fmtVehicle(c.vehicleNo)}
                      </span>
                    </span>
                    <span className="shrink-0 tabular">{inr(c.taxableAmount)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
