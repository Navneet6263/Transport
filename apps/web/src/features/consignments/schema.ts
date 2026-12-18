import { z } from 'zod';
import { fmtVehicle, normaliseVehicle, toInputDate, todayISO } from '@/lib/format';
import type { Consignment } from '@/lib/types';

const money = z.number({ error: 'Enter an amount' }).min(0, 'Cannot be negative');
const optionalMoney = z.number().min(0, 'Cannot be negative').optional();
const remark = z.string().max(200).optional();

export const consignmentSchema = z
  .object({
    lrNo: z.string().trim().min(1, 'LR No. is required').max(30),
    extraLrNos: z.array(z.string()).max(5, 'Up to 5 extra LR numbers'),
    consignmentDate: z.string().min(1, 'Choose a date'),
    fromLocation: z.string().trim().min(2, 'Enter origin'),
    toLocation: z.string().trim().min(2, 'Enter destination'),
    actualDestination: z.string().max(80).optional(),
    materialType: z.string().trim().min(2, 'Choose or type a material'),
    loadType: z.string().min(1, 'Choose load type'),
    extraRemark: remark,
    consignorName: z.string().trim().min(2, 'Enter consignor name'),
    consigneeName: z.string().trim().min(2, 'Enter consignee name'),
    consignorInvoiceNos: z.array(z.string()).max(10, 'Up to 10 invoice numbers'),
    internalNo: z.string().trim().max(40).optional(),
    invoiceNote: z.string().max(300, 'Keep it under 300 characters').optional(),
    srlRate: money,
    srlRateRemark: remark,
    extraCharges: optionalMoney,
    extraChargesRemark: remark,
    detentionCharges: optionalMoney,
    detentionRemark: remark,
    changeDeliveryCharges: optionalMoney,
    changeDeliveryRemark: remark,
    unloadingCharges: optionalMoney,
    unloadingRemark: remark,
    customerId: z.string().min(1, 'Choose Bill to Party'),
    transporterId: z.string().min(1, 'Choose transporter'),
    vehicleNo: z
      .string()
      .trim()
      .transform(normaliseVehicle)
      .pipe(z.string().regex(/^[A-Z0-9]{6,12}$/, 'Enter a valid vehicle number, e.g. DD/03/U/9493')),
    freight: money,
    transporterDetention: optionalMoney,
    transporterUnloading: optionalMoney,
    transporterExtraRun: optionalMoney,
    advance: optionalMoney,
  })
  .refine((v) => (v.advance ?? 0) <= transporterTotal(v), {
    path: ['advance'],
    message: 'Advance cannot be more than the total payable to the transporter',
  });

/** Freight + detention + unloading + extra run – what we owe the transporter. */
export function transporterTotal(v: {
  freight?: number;
  transporterDetention?: number;
  transporterUnloading?: number;
  transporterExtraRun?: number;
}): number {
  const n = (x?: number) => (typeof x === 'number' && Number.isFinite(x) ? x : 0);
  return Math.round((n(v.freight) + n(v.transporterDetention) + n(v.transporterUnloading) + n(v.transporterExtraRun)) * 100) / 100;
}

export type ConsignmentInput = z.input<typeof consignmentSchema>;
export type ConsignmentValues = z.output<typeof consignmentSchema>;

/** Register option for number inputs: empty → undefined, otherwise a number. */
export const asNumber = { setValueAs: (v: unknown) => (v === '' || v === null || v === undefined ? undefined : Number(v)) };

export function emptyConsignment(): ConsignmentInput {
  return {
    lrNo: '',
    extraLrNos: [],
    consignmentDate: todayISO(),
    fromLocation: '',
    toLocation: '',
    actualDestination: '',
    materialType: '',
    loadType: '',
    extraRemark: '',
    consignorName: '',
    consigneeName: '',
    consignorInvoiceNos: [],
    internalNo: '',
    invoiceNote: '',
    srlRate: undefined as unknown as number,
    customerId: '',
    transporterId: '',
    vehicleNo: '',
    freight: undefined as unknown as number,
  };
}

export function consignmentToForm(c: Consignment): ConsignmentInput {
  return {
    lrNo: c.lrNo,
    extraLrNos: c.extraLrNos,
    consignmentDate: toInputDate(c.consignmentDate),
    fromLocation: c.fromLocation,
    toLocation: c.toLocation,
    actualDestination: c.actualDestination,
    materialType: c.materialType,
    loadType: c.loadType,
    extraRemark: c.extraRemark,
    consignorName: c.consignorName,
    consigneeName: c.consigneeName,
    consignorInvoiceNos: c.consignorInvoiceNos,
    internalNo: c.internalNo,
    invoiceNote: c.invoiceNote,
    srlRate: c.srlRate,
    srlRateRemark: c.srlRateRemark,
    extraCharges: c.extraCharges || undefined,
    extraChargesRemark: c.extraChargesRemark,
    detentionCharges: c.detentionCharges || undefined,
    detentionRemark: c.detentionRemark,
    changeDeliveryCharges: c.changeDeliveryCharges || undefined,
    changeDeliveryRemark: c.changeDeliveryRemark,
    unloadingCharges: c.unloadingCharges || undefined,
    unloadingRemark: c.unloadingRemark,
    customerId: c.customerId,
    transporterId: c.transporterId,
    vehicleNo: fmtVehicle(c.vehicleNo),
    freight: c.freight,
    transporterDetention: c.transporterDetention || undefined,
    transporterUnloading: c.transporterUnloading || undefined,
    transporterExtraRun: c.transporterExtraRun || undefined,
    advance: c.advance || undefined,
  };
}
