import { Prisma } from '@prisma/client';
import { invoicePayable, sum, toNum } from '../common/utils/money';

/**
 * Rebuild an invoice's line snapshots and totals from the LRs currently attached to it.
 * Call inside a transaction whenever an invoice's LRs or those LRs' charges change.
 */
export async function recalculateInvoice(tx: Prisma.TransactionClient, invoiceId: string) {
  const invoice = await tx.invoice.findUniqueOrThrow({
    where: { id: invoiceId },
    select: { reverseCharge: true, amountReceived: true },
  });
  const lrs = await tx.consignment.findMany({
    where: { invoiceId },
    select: { id: true, taxableAmount: true, gstAmount: true, totalAmount: true },
  });

  await tx.invoiceItem.deleteMany({ where: { invoiceId } });
  if (lrs.length) {
    await tx.invoiceItem.createMany({
      data: lrs.map((c) => ({
        invoiceId,
        consignmentId: c.id,
        taxableAmount: c.taxableAmount,
        gstAmount: c.gstAmount,
        totalAmount: c.totalAmount,
      })),
    });
  }

  const taxableAmount = sum(lrs.map((c) => c.taxableAmount));
  const gstAmount = sum(lrs.map((c) => c.gstAmount));
  const totalAmount = invoicePayable(taxableAmount, gstAmount, invoice.reverseCharge);

  await tx.invoice.update({
    where: { id: invoiceId },
    data: {
      taxableAmount,
      gstAmount,
      totalAmount,
      collectionStatus: collectionStatusFor(toNum(invoice.amountReceived), totalAmount),
    },
  });
}

export function collectionStatusFor(received: number, total: number) {
  if (received <= 0) return 'UNPAID' as const;
  if (received + 0.005 >= total) return 'PAID' as const;
  return 'PARTIAL' as const;
}
