import { Prisma } from '@prisma/client';
import { parseDateOnly } from '../common/utils/dates';
import { InvoiceListQueryDto } from './invoices.dto';

export function buildInvoiceWhere(q: InvoiceListQueryDto): Prisma.InvoiceWhereInput {
  const and: Prisma.InvoiceWhereInput[] = [];
  const s = q.search?.trim();
  if (s) {
    and.push({
      OR: [
        { invoiceNo: { contains: s, mode: 'insensitive' } },
        { customer: { name: { contains: s, mode: 'insensitive' } } },
        { consignments: { some: { lrNo: { contains: s, mode: 'insensitive' } } } },
      ],
    });
  }
  if (q.status) and.push({ status: q.status });
  if (q.collectionStatus) and.push({ collectionStatus: q.collectionStatus });
  if (q.customerId) and.push({ customerId: q.customerId });
  if (q.from) and.push({ invoiceDate: { gte: parseDateOnly(q.from) } });
  if (q.to) and.push({ invoiceDate: { lte: parseDateOnly(q.to) } });
  return and.length ? { AND: and } : {};
}

export const INVOICE_LIST_SELECT = {
  id: true,
  invoiceNo: true,
  invoiceDate: true,
  status: true,
  taxableAmount: true,
  gstAmount: true,
  totalAmount: true,
  amountReceived: true,
  collectionStatus: true,
  reverseCharge: true,
  customer: { select: { id: true, name: true } },
  createdBy: { select: { id: true, name: true } },
  _count: { select: { consignments: true } },
} satisfies Prisma.InvoiceSelect;

export const INVOICE_DETAIL_INCLUDE = {
  customer: true,
  createdBy: { select: { id: true, name: true } },
  approvedBy: { select: { id: true, name: true } },
  payments: {
    orderBy: { paymentDate: 'asc' },
    include: { createdBy: { select: { id: true, name: true } } },
  },
  // Items are snapshots, so a cancelled invoice still shows the LRs it contained.
  items: {
    orderBy: { consignment: { consignmentDate: 'asc' } },
    include: {
      consignment: {
        include: {
          transporter: { select: { id: true, name: true } },
          documents: {
            orderBy: { createdAt: 'asc' },
            select: { id: true, type: true, originalName: true, mimeType: true, size: true, createdAt: true },
          },
        },
      },
    },
  },
} satisfies Prisma.InvoiceInclude;

export type InvoiceDetail = Prisma.InvoiceGetPayload<{ include: typeof INVOICE_DETAIL_INCLUDE }>;
