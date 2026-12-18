import { Prisma } from '@prisma/client';

/** Round to 2 decimals using half-up, avoiding binary float drift (e.g. 1.005 → 1.01). */
export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function toNum(value: Prisma.Decimal | number | null | undefined): number {
  if (value === null || value === undefined) return 0;
  return typeof value === 'number' ? value : value.toNumber();
}

export function sum(values: Array<Prisma.Decimal | number | null | undefined>): number {
  return round2(values.reduce<number>((acc, v) => acc + toNum(v), 0));
}

export interface ChargeInput {
  srlRate: number;
  extraCharges?: number;
  detentionCharges?: number;
  changeDeliveryCharges?: number;
  unloadingCharges?: number;
}

export interface ChargeTotals {
  taxableAmount: number;
  gstAmount: number;
  totalAmount: number;
}

/** Billing totals for one LR: taxable value, GST on it, and the gross (taxable + GST). */
export function computeCharges(input: ChargeInput, gstRate: number): ChargeTotals {
  const taxableAmount = round2(
    input.srlRate +
      (input.extraCharges ?? 0) +
      (input.detentionCharges ?? 0) +
      (input.changeDeliveryCharges ?? 0) +
      (input.unloadingCharges ?? 0),
  );
  const gstAmount = round2((taxableAmount * gstRate) / 100);
  return { taxableAmount, gstAmount, totalAmount: round2(taxableAmount + gstAmount) };
}

export interface TransporterChargeInput {
  freight: number;
  transporterDetention?: number;
  transporterUnloading?: number;
  transporterExtraRun?: number;
}

/** Total owed to the transporter for one LR: freight plus detention, unloading and extra run. */
export function transporterPayable(input: TransporterChargeInput): number {
  return round2(
    input.freight + (input.transporterDetention ?? 0) + (input.transporterUnloading ?? 0) + (input.transporterExtraRun ?? 0),
  );
}

/**
 * Amount the customer pays us on an invoice.
 * Under reverse charge (RCM) GST is printed on the invoice but the customer pays it to the
 * government directly, so it is not part of what we collect.
 */
export function invoicePayable(taxable: number, gst: number, reverseCharge: boolean): number {
  return reverseCharge ? round2(taxable) : round2(taxable + gst);
}
