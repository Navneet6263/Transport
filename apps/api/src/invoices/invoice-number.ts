import { Prisma } from '@prisma/client';

/** Key in InvoiceSequence for the running (non-FY) series. */
const RUNNING = 'RUNNING';

interface NumberingSettings {
  invoiceNumberStyle: string;
  invoiceNextNumber: number;
  invoicePrefix: string;
}

/**
 * Next invoice number. Two styles:
 *  - SIMPLE: one running number like the client's existing invoices (9168, 9169 …). The admin sets
 *    "next number" in Settings once, so the series continues from their old books.
 *  - PREFIX_FY: "SRL/26-27/007", restarting every financial year.
 * The upsert/increment runs inside the caller's transaction, so two people saving at the same
 * moment can never receive the same number.
 */
export async function nextInvoiceNumber(tx: Prisma.TransactionClient, s: NumberingSettings, fy: string): Promise<string> {
  if (s.invoiceNumberStyle !== 'SIMPLE') {
    const seq = await tx.invoiceSequence.upsert({
      where: { financialYear: fy },
      create: { financialYear: fy, lastNumber: 1 },
      update: { lastNumber: { increment: 1 } },
    });
    return `${s.invoicePrefix}/${fy}/${String(seq.lastNumber).padStart(3, '0')}`;
  }

  const floor = Math.max(1, s.invoiceNextNumber) - 1;
  await tx.invoiceSequence.upsert({
    where: { financialYear: RUNNING },
    create: { financialYear: RUNNING, lastNumber: floor },
    update: {},
  });
  // If the admin moved "next number" forward, jump the series up to it.
  await tx.invoiceSequence.updateMany({ where: { financialYear: RUNNING, lastNumber: { lt: floor } }, data: { lastNumber: floor } });
  // The increment locks the row, so concurrent saves queue up. Numbers already used
  // (e.g. an old invoice with the same number) are skipped.
  for (;;) {
    const seq = await tx.invoiceSequence.update({ where: { financialYear: RUNNING }, data: { lastNumber: { increment: 1 } } });
    const candidate = String(seq.lastNumber);
    const taken = await tx.invoice.findUnique({ where: { invoiceNo: candidate }, select: { id: true } });
    if (!taken) return candidate;
  }
}
