'use client';

import { Input, Select } from '@/components/ui/input';
import { firstOfMonthISO, todayISO } from '@/lib/format';
import { useCustomers, useTransporters } from '@/lib/queries';
import type { ReportFilter } from '@/lib/types';

export type FilterValues = Partial<Record<'from' | 'to' | 'customerId' | 'transporterId' | 'advanceStatus' | 'balanceStatus' | 'podStatus', string>>;

const PRESETS: Array<{ label: string; range: () => [string, string] }> = [
  { label: 'This month', range: () => [firstOfMonthISO(), todayISO()] },
  {
    label: 'Last month',
    range: () => {
      const d = new Date();
      const first = new Date(d.getFullYear(), d.getMonth() - 1, 1);
      const last = new Date(d.getFullYear(), d.getMonth(), 0);
      const iso = (x: Date) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
      return [iso(first), iso(last)];
    },
  },
  {
    label: 'This FY',
    range: () => {
      const d = new Date();
      const start = d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1;
      return [`${start}-04-01`, todayISO()];
    },
  },
  { label: 'All time', range: () => ['', ''] },
];

export function ReportFilters({ filters, value, onChange }: { filters: ReportFilter[]; value: FilterValues; onChange: (v: FilterValues) => void }) {
  const { data: customers } = useCustomers();
  const { data: transporters } = useTransporters();
  const set = (patch: FilterValues) => onChange({ ...value, ...patch });

  return (
    <div className="space-y-3">
      {filters.includes('date') && (
        <div className="relative -mx-1 flex gap-2 overflow-x-auto px-1 pb-1 sm:flex-wrap">
          {PRESETS.map((p) => {
            const [from, to] = p.range();
            const active = (value.from ?? '') === from && (value.to ?? '') === to;
            return (
              <button
                key={p.label}
                onClick={() => set({ from, to })}
                className={`shrink-0 rounded-full border px-3 py-1 text-sm transition ${active ? 'border-brand-600 bg-brand-50 text-brand-700' : 'border-line bg-white text-ink-soft hover:text-ink'}`}
              >
                {p.label}
              </button>
            );
          })}
        </div>
      )}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {filters.includes('date') && (
          <>
            <Input type="date" aria-label="From date" value={value.from ?? ''} onChange={(e) => set({ from: e.target.value })} />
            <Input type="date" aria-label="To date" value={value.to ?? ''} onChange={(e) => set({ to: e.target.value })} />
          </>
        )}
        {filters.includes('customer') && (
          <Select wrapperClassName="col-span-2 sm:col-span-1" aria-label="Customer" value={value.customerId ?? ''} onChange={(e) => set({ customerId: e.target.value })}>
            <option value="">All customers</option>
            {customers?.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        )}
        {filters.includes('transporter') && (
          <Select wrapperClassName="col-span-2 sm:col-span-1" aria-label="Transporter" value={value.transporterId ?? ''} onChange={(e) => set({ transporterId: e.target.value })}>
            <option value="">All transporters</option>
            {transporters?.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </Select>
        )}
        {filters.includes('advanceStatus') && (
          <Select aria-label="Advance status" value={value.advanceStatus ?? ''} onChange={(e) => set({ advanceStatus: e.target.value })}>
            <option value="">Advance: any</option>
            <option value="UNPAID">Advance unpaid</option>
            <option value="PAID">Advance paid</option>
          </Select>
        )}
        {filters.includes('balanceStatus') && (
          <Select aria-label="Balance status" value={value.balanceStatus ?? ''} onChange={(e) => set({ balanceStatus: e.target.value })}>
            <option value="">Balance: any</option>
            <option value="UNPAID">Balance unpaid</option>
            <option value="PAID">Balance paid</option>
          </Select>
        )}
        {filters.includes('podStatus') && (
          <Select aria-label="POD status" value={value.podStatus ?? ''} onChange={(e) => set({ podStatus: e.target.value })}>
            <option value="">POD: any</option>
            <option value="NOT_RECEIVED">POD not received</option>
            <option value="RECEIVED">POD received</option>
          </Select>
        )}
      </div>
    </div>
  );
}
