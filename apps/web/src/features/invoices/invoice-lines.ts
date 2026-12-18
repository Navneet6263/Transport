import { round2 } from '@/lib/format';
import type { Consignment } from '@/lib/types';

/** Same rules as the PDF (apps/api/src/invoices/pdf/invoice-lines.ts) so the preview matches the print. */
export interface PreviewLine {
  text: string;
  strong?: boolean;
  plus?: boolean;
  amount?: number;
  rate?: string;
}

const EXTRA: Array<[keyof Consignment, keyof Consignment, string]> = [
  ['extraCharges', 'extraChargesRemark', 'Extra charges'],
  ['detentionCharges', 'detentionRemark', 'Detention charges'],
  ['changeDeliveryCharges', 'changeDeliveryRemark', 'Change in delivery charges'],
  ['unloadingCharges', 'unloadingRemark', 'Unloading charges'],
];

export function slashDate(iso: string): string {
  const [y, m, d] = iso.slice(0, 10).split('-');
  return `${d}/${m}/${y}`;
}

export function plainAmount(v: number): string {
  const r = round2(v);
  return Number.isInteger(r) ? String(r) : r.toFixed(2);
}

export function particulars(lrs: Consignment[]): PreviewLine[][] {
  return lrs.map((c, i) => {
    const block: PreviewLine[] = [
      { text: `From ${c.fromLocation} to ${c.toLocation} as per`, plus: i > 0, amount: c.srlRate, rate: i === 0 ? 'Fixed' : undefined },
      { text: `LR No.${[c.lrNo, ...c.extraLrNos].join(', ')} Dated ${slashDate(c.consignmentDate)}` },
    ];
    if (c.internalNo) block.push({ text: `Internal No.: -${c.internalNo}`, strong: true });
    for (const line of c.invoiceNote.split('\n').map((l) => l.trim()).filter(Boolean)) block.push({ text: line, strong: true });
    for (const [amountKey, remarkKey, label] of EXTRA) {
      const amount = Number(c[amountKey]) || 0;
      if (!amount) continue;
      const remark = String(c[remarkKey] ?? '').trim();
      block.push({ text: remark ? `${label} ${remark}` : label, plus: true, amount });
    }
    return block;
  });
}

const ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen',
  'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
const below100 = (n: number) => (n < 20 ? ONES[n] : n % 10 ? `${TENS[Math.floor(n / 10)]}-${ONES[n % 10]}` : TENS[n / 10]);
const below1000 = (n: number) =>
  [Math.floor(n / 100) ? `${ONES[Math.floor(n / 100)]} Hundred` : '', n % 100 ? below100(n % 100) : ''].filter(Boolean).join(' ');

/** "Fifty-Five Thousand Five Hundred Only" – the client's style (Lac, hyphenated tens). */
export function amountInWords(amount: number): string {
  let rest = Math.floor(amount);
  const paise = Math.round((amount - rest) * 100);
  const parts: string[] = [];
  for (const [size, label] of [[1e7, 'Crore'], [1e5, 'Lac'], [1e3, 'Thousand']] as const) {
    const count = Math.floor(rest / size);
    if (count) {
      parts.push(`${count >= 100 ? below1000(count) : below100(count)} ${label}`);
      rest %= size;
    }
  }
  if (rest) parts.push(below1000(rest));
  return `${parts.join(' ') || 'Zero'}${paise ? ` and ${below100(paise)} Paise` : ''} Only`;
}

/** CGST+SGST inside the state, IGST across states (GSTIN state code wins over the typed state). */
export function isInterState(company: { gstin: string; state: string }, customer: { gstin: string; state: string }) {
  if (company.gstin.length >= 2 && customer.gstin.length >= 2) return company.gstin.slice(0, 2) !== customer.gstin.slice(0, 2);
  const a = company.state.trim().toLowerCase();
  const b = customer.state.trim().toLowerCase();
  return !!a && !!b && a !== b;
}
