import { Prisma } from '@prisma/client';

/**
 * Next invoice number for a financial year, e.g. "SRL/25-26/007".
 * The upsert+increment runs inside the caller's transaction, so two people generating
 * invoices at the same moment can never receive the same number.
 */
export async function nextInvoiceNumber(tx: Prisma.TransactionClient, prefix: string, fy: string): Promise<string> {
  const seq = await tx.invoiceSequence.upsert({
    where: { financialYear: fy },
    create: { financialYear: fy, lastNumber: 1 },
    update: { lastNumber: { increment: 1 } },
  });
  return `${prefix}/${fy}/${String(seq.lastNumber).padStart(3, '0')}`;
}
