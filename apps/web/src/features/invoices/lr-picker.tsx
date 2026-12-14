'use client';

import { useQuery } from '@tanstack/react-query';
import { Plus, Search } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ApiError, api } from '@/lib/api';
import { cn } from '@/lib/cn';
import { fmtDate, inr } from '@/lib/format';
import type { Consignment, ConsignmentRow } from '@/lib/types';

interface Props {
  customerId: string;
  selectedIds: string[];
  /** Id of the invoice being edited – its own LRs are not "taken". */
  invoiceId?: string;
  onAdd: (lr: ConsignmentRow | Consignment) => void;
}

/**
 * Two ways to add LRs:
 *  1. Type an SRL LR No. → details load automatically (as the client asked).
 *  2. Tick from the list of this customer's LRs that are not invoiced yet.
 */
export function LrPicker({ customerId, selectedIds, invoiceId, onAdd }: Props) {
  const [lrNo, setLrNo] = useState('');
  const [error, setError] = useState('');
  const [looking, setLooking] = useState(false);

  const { data: open } = useQuery({
    queryKey: ['uninvoiced', customerId],
    queryFn: () => api<ConsignmentRow[]>(`/invoices/uninvoiced/${customerId}`),
    enabled: !!customerId,
  });
  const available = (open ?? []).filter((c) => !selectedIds.includes(c.id));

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
          Add by SRL LR No.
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
              placeholder="e.g. SRL1234, then Enter"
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
        <div>
          <p className="mb-2 text-[13px] font-medium">
            Not yet invoiced for this party <span className="text-ink-soft">({available.length})</span>
          </p>
          {available.length === 0 ? (
            <p className="rounded-xl bg-zinc-50 px-4 py-3 text-sm text-ink-soft">All LRs of this party are already invoiced.</p>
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
                      <span className="block font-medium">{c.lrNo}</span>
                      <span className="block truncate text-xs text-ink-soft">
                        {fmtDate(c.consignmentDate)} · {c.fromLocation} → {c.toLocation} · {c.vehicleNo}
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
