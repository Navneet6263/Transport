import { round2, toNum } from '../../common/utils/money';
import { InvoiceDetail } from '../invoice-queries';

/** One printed line in the "Particulars" column. */
export interface ParticularLine {
  text: string;
  /** Bold + underlined, like "Internal No.: -95118301" and "E 30 Machine (FTL)" on the client's invoices. */
  strong?: boolean;
  /** Bold "(+) " in front of the text – used for every LR after the first and for extra charges. */
  plus?: boolean;
  /** Printed in the Amount column on this line. */
  amount?: number;
  /** Printed in the Rate column on this line. */
  rate?: string;
}

/** Lines that must stay together on one page (one LR with its extra charges). */
export type ParticularBlock = ParticularLine[];

const EXTRA_CHARGES = [
  ['extraCharges', 'extraChargesRemark', 'Extra charges'],
  ['detentionCharges', 'detentionRemark', 'Detention charges'],
  ['changeDeliveryCharges', 'changeDeliveryRemark', 'Change in delivery charges'],
  ['unloadingCharges', 'unloadingRemark', 'Unloading charges'],
] as const;

/** "15/12/2026" – the date style used on the client's invoices. */
export function slashDate(d: Date): string {
  const dd = String(d.getUTCDate()).padStart(2, '0');
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  return `${dd}/${mm}/${d.getUTCFullYear()}`;
}

/** Whole rupees print as "17500"; paise only when present ("17500.50"). */
export function plainAmount(value: number): string {
  const v = round2(value);
  return Number.isInteger(v) ? String(v) : v.toFixed(2);
}

/**
 * Builds the Particulars column exactly like the client's manual invoices:
 *
 *   From Pune to Jaysingpur as per              Fixed   17500
 *   LR No.14595 Dated 15/12/2026
 *   Internal No.: -95118301          (bold, underlined – KION billing no.)
 *   Mail for rate                    (bold, underlined – invoice note lines)
 *   (+) From Vadodara to Pune as per                    38000
 *   …
 *   (+) Detention charges for which mail copy duly attached.   1000
 */
export function buildParticulars(inv: InvoiceDetail): ParticularBlock[] {
  return inv.items.map((item, i) => {
    const c = item.consignment;
    const lrNos = [c.lrNo, ...c.extraLrNos].join(', ');
    const block: ParticularBlock = [
      {
        text: `From ${c.fromLocation} to ${c.toLocation} as per`,
        plus: i > 0,
        amount: toNum(c.srlRate),
        rate: i === 0 ? 'Fixed' : undefined,
      },
      { text: `LR No.${lrNos} Dated ${slashDate(c.consignmentDate)}` },
    ];
    if (c.internalNo) block.push({ text: `Internal No.: -${c.internalNo}`, strong: true });
    for (const line of c.invoiceNote.split('\n').map((l) => l.trim()).filter(Boolean)) {
      block.push({ text: line, strong: true });
    }
    for (const [amountKey, remarkKey, label] of EXTRA_CHARGES) {
      const amount = toNum(c[amountKey]);
      if (!amount) continue;
      const remark = c[remarkKey].trim();
      block.push({ text: remark ? `${label} ${remark}` : label, plus: true, amount });
    }
    return block;
  });
}

export interface TaxRow {
  label: string;
  value: string;
}

/**
 * CGST / SGST / IGST rows under the table. Under RCM every row reads "RCM" (as on the client's
 * invoices); otherwise the actual split, with "-" for the tax that does not apply.
 */
export function taxRows(inv: InvoiceDetail, interState: boolean): TaxRow[] {
  if (inv.reverseCharge) {
    return [
      { label: 'CGST', value: 'RCM' },
      { label: 'SGST', value: 'RCM' },
      { label: 'IGST', value: 'RCM' },
    ];
  }
  const gst = toNum(inv.gstAmount);
  const rate = toNum(inv.gstRate);
  const half = round2(gst / 2);
  return interState
    ? [
        { label: 'CGST', value: '-' },
        { label: 'SGST', value: '-' },
        { label: `IGST ${rate}%`, value: plainAmount(gst) },
      ]
    : [
        { label: `CGST ${rate / 2}%`, value: plainAmount(half) },
        { label: `SGST ${rate / 2}%`, value: plainAmount(round2(gst - half)) },
        { label: 'IGST', value: '-' },
      ];
}
