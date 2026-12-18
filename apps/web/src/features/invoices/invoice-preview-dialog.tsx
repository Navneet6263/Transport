'use client';

import { Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { fileUrl } from '@/lib/api';
import { cn } from '@/lib/cn';
import { round2 } from '@/lib/format';
import type { Consignment, Customer, Settings } from '@/lib/types';
import { amountInWords, isInterState, particulars, plainAmount, slashDate } from './invoice-lines';

interface Props {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  confirmLabel: string;
  loading?: boolean;
  invoiceNo?: string;
  invoiceDate: string;
  customer?: Customer;
  lrs: Consignment[];
  rcm: boolean;
  isCash: boolean;
  gstRate: number;
  settings?: Settings;
}

/** What the printed invoice will look like – checked before the invoice is saved (client request). */
export function InvoicePreviewDialog(p: Props) {
  const s = p.settings;
  const taxable = round2(p.lrs.reduce((a, c) => a + c.taxableAmount, 0));
  const gst = round2(p.lrs.reduce((a, c) => a + c.gstAmount, 0));
  const total = p.rcm ? taxable : round2(taxable + gst);
  const inter = !!s && !!p.customer && isInterState(s, p.customer);
  const half = round2(gst / 2);
  const taxes: Array<[string, string]> = p.rcm
    ? [['CGST', 'RCM'], ['SGST', 'RCM'], ['IGST', 'RCM']]
    : inter
      ? [['CGST', '-'], ['SGST', '-'], [`IGST ${p.gstRate}%`, plainAmount(gst)]]
      : [[`CGST ${p.gstRate / 2}%`, plainAmount(half)], [`SGST ${p.gstRate / 2}%`, plainAmount(round2(gst - half))], ['IGST', '-']];

  return (
    <Dialog
      open={p.open}
      onClose={p.onClose}
      size="xl"
      title="Invoice Preview"
      description="Check every line. This is how the printed invoice will read."
      footer={
        <>
          <Button variant="secondary" onClick={p.onClose}>
            Back To Edit
          </Button>
          <Button loading={p.loading} onClick={p.onConfirm} icon={<Check className="size-4" />}>
            {p.confirmLabel}
          </Button>
        </>
      }
    >
      <div className="overflow-x-auto pb-2">
        <div className="min-w-[560px] border-2 border-ink p-4 text-[13px] text-ink">
          <p className="text-center text-sm font-bold">TAX INVOICE</p>
          <div className="mt-2 grid grid-cols-[38%_1fr] items-center gap-6 pl-6">
            <div className="text-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={s?.hasLogo ? `${fileUrl('/settings/assets/logo')}?v=${encodeURIComponent(s.updatedAt)}` : '/brand/srl-logo.png'}
                alt={s?.companyName ?? 'Logo'}
                className="mx-auto max-h-28 w-full object-contain"
              />
              {s?.hasLogo && s.tagline && <p className="text-xs font-bold italic">“{s.tagline}”</p>}
            </div>
            <div className="space-y-0.5 text-[12px] leading-snug">
              <p className="mb-1.5 text-[26px] font-bold leading-none">
                <span className="text-[#0A2F41]">{s?.companyName.split(' ')[0]}</span>{' '}
                <span className="text-[#C00000]">{s?.companyName.split(' ').slice(1).join(' ')}</span>
              </p>
              <p>{s?.address}</p>
              <p>
                {s?.city}
                {s?.pincode && `: - ${s.pincode}`} {s?.phone && `Mob.: - ${/^\d{10}$/.test(s.phone) ? `+91 ${s.phone}` : s.phone}`}
              </p>
              {s?.website && <p>Web Site:- {s.website}</p>}
              {s?.email && <p>Email: - {s.email}</p>}
            </div>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-3">
            <div className="border border-ink p-2">
              <p className="font-bold">Bill To,</p>
              <p className="font-bold">{p.customer?.name}</p>
              <p className="whitespace-pre-line text-[11px]">{p.customer?.address}</p>
              {p.customer?.gstin && <p className="text-xs font-bold">GSTIN No. {p.customer.gstin}</p>}
            </div>
            <div className="space-y-1.5">
              <p className="border border-ink px-2 py-1 font-bold">Invoice No.: - {p.invoiceNo ?? <span className="font-normal text-ink-soft">given on save</span>}</p>
              <p className="border border-ink px-2 py-1 font-bold">Date: - {slashDate(p.invoiceDate)}</p>
              <div className="grid grid-cols-2 gap-3">
                {['Cash', 'Credit'].map((m) => (
                  <p key={m} className="border border-ink px-2 py-1 text-center font-bold">
                    {m} {(m === 'Cash') === p.isCash && <span className="text-blue-600">✓</span>}
                  </p>
                ))}
              </div>
            </div>
          </div>

          <table className="mt-3 w-full border border-ink">
            <thead>
              <tr className="border-b border-ink">
                <th className="py-1 font-bold">Particulars</th>
                <th className="w-20 border-l border-ink font-bold">Rate</th>
                <th className="w-24 border-l border-ink font-bold">Amount</th>
              </tr>
            </thead>
            <tbody>
              {particulars(p.lrs).flatMap((block, b) =>
                block.map((l, i) => (
                  <tr key={`${b}-${i}`}>
                    <td className={cn('px-2 py-0.5', i === block.length - 1 && 'pb-3')}>
                      {l.plus && <b>(+) </b>}
                      <span className={cn(l.strong && 'font-bold underline')}>{l.text}</span>
                    </td>
                    <td className="border-l border-ink text-center">{l.rate}</td>
                    <td className="border-l border-ink pr-2 text-right tabular">{l.amount !== undefined ? plainAmount(l.amount) : ''}</td>
                  </tr>
                )),
              )}
              {taxes.map(([label, value], i) => (
                <tr key={label} className="border-t border-ink text-[11px] font-bold">
                  {i === 0 && (
                    <td rowSpan={4} className="px-2 align-middle text-sm font-bold">
                      Rs. {amountInWords(total)}.
                    </td>
                  )}
                  <td className="border-l border-ink text-center">{label}</td>
                  <td className="border-l border-ink text-center">{value}</td>
                </tr>
              ))}
              <tr className="border-t border-ink">
                <td className="border-l border-ink text-center font-bold">TOTAL</td>
                <td className="border-l border-ink pr-2 text-right text-base tabular">{plainAmount(total)}</td>
              </tr>
            </tbody>
          </table>
          {p.rcm && (
            <p className="mt-2 border border-ink py-1 text-center text-[11px] font-bold">
              GST is payable by the Service Receiver under the Reverse Charge Mechanism (RCM)
            </p>
          )}
        </div>
      </div>
    </Dialog>
  );
}
