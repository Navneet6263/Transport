import { InvoiceStatus, Prisma } from '@prisma/client';
import { parseDateOnly } from '../common/utils/dates';
import { ConsignmentListQueryDto } from './consignments.dto';

/** Invoices in these states "hold" their LRs – the LR can't be added to another invoice. */
export const ACTIVE_INVOICE_STATUSES: InvoiceStatus[] = [
  InvoiceStatus.DRAFT,
  InvoiceStatus.PENDING_APPROVAL,
  InvoiceStatus.APPROVED,
  InvoiceStatus.REJECTED,
];

/** Invoices in these states are locked – the LRs inside them can't be edited. */
export const LOCKED_INVOICE_STATUSES: InvoiceStatus[] = [InvoiceStatus.PENDING_APPROVAL, InvoiceStatus.APPROVED];

export function buildConsignmentWhere(q: Omit<ConsignmentListQueryDto, 'page' | 'pageSize'>): Prisma.ConsignmentWhereInput {
  const and: Prisma.ConsignmentWhereInput[] = [];
  const s = q.search?.trim();

  if (s) {
    and.push({
      OR: [
        { lrNo: { contains: s, mode: 'insensitive' } },
        { extraLrNos: { has: s.replace(/\s+/g, '').toUpperCase() } },
        { vehicleNo: { contains: s.replace(/[\s/.-]+/g, ''), mode: 'insensitive' } },
        { consignorName: { contains: s, mode: 'insensitive' } },
        { consigneeName: { contains: s, mode: 'insensitive' } },
        { fromLocation: { contains: s, mode: 'insensitive' } },
        { toLocation: { contains: s, mode: 'insensitive' } },
      ],
    });
  }
  if (q.customerId) and.push({ customerId: q.customerId });
  if (q.transporterId) and.push({ transporterId: q.transporterId });
  if (q.from) and.push({ consignmentDate: { gte: parseDateOnly(q.from) } });
  if (q.to) and.push({ consignmentDate: { lte: parseDateOnly(q.to) } });
  if (q.podStatus) and.push({ podStatus: q.podStatus });
  if (q.dealerPodStatus) and.push({ dealerPodStatus: q.dealerPodStatus });
  if (q.advanceStatus) and.push({ advanceStatus: q.advanceStatus });
  if (q.balanceStatus) and.push({ balanceStatus: q.balanceStatus });
  if (q.invoiced === 'yes') and.push({ invoiceId: { not: null } });
  if (q.invoiced === 'no') and.push({ invoiceId: null });

  return and.length ? { AND: and } : {};
}

/** Columns needed by list screens – keeps payloads small. */
export const CONSIGNMENT_LIST_SELECT = {
  id: true,
  lrNo: true,
  extraLrNos: true,
  consignmentDate: true,
  fromLocation: true,
  toLocation: true,
  actualDestination: true,
  materialType: true,
  loadType: true,
  vehicleNo: true,
  consignorName: true,
  consigneeName: true,
  taxableAmount: true,
  gstAmount: true,
  totalAmount: true,
  freight: true,
  transporterDetention: true,
  transporterUnloading: true,
  transporterExtraRun: true,
  transporterPayable: true,
  advance: true,
  advanceStatus: true,
  advancePaidOn: true,
  balanceStatus: true,
  balancePaidOn: true,
  podStatus: true,
  dealerPodStatus: true,
  customer: { select: { id: true, name: true } },
  transporter: { select: { id: true, name: true, phone: true } },
  invoice: { select: { id: true, invoiceNo: true, status: true } },
} satisfies Prisma.ConsignmentSelect;
