import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InvoiceStatus, Prisma } from '@prisma/client';
import { Paginated, paginate } from '../common/dto/list-query.dto';
import { parseDateOnly } from '../common/utils/dates';
import { round2, sum, toNum } from '../common/utils/money';
import { collectionStatusFor } from '../invoices/invoice-totals';
import { PrismaService } from '../prisma/prisma.service';
import { CreatePaymentDto, PaymentListQueryDto } from './payments.dto';

const PAYMENT_SELECT = {
  id: true,
  paymentDate: true,
  amount: true,
  tdsAmount: true,
  mode: true,
  reference: true,
  note: true,
  createdAt: true,
  createdBy: { select: { id: true, name: true } },
  invoice: {
    select: { id: true, invoiceNo: true, totalAmount: true, customer: { select: { id: true, name: true } } },
  },
} satisfies Prisma.CustomerPaymentSelect;

@Injectable()
export class PaymentsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(q: PaymentListQueryDto): Promise<Paginated<unknown>> {
    const and: Prisma.CustomerPaymentWhereInput[] = [];
    const s = q.search?.trim();
    if (s) {
      and.push({
        OR: [
          { reference: { contains: s, mode: 'insensitive' } },
          { invoice: { invoiceNo: { contains: s, mode: 'insensitive' } } },
          { invoice: { customer: { name: { contains: s, mode: 'insensitive' } } } },
        ],
      });
    }
    if (q.customerId) and.push({ invoice: { customerId: q.customerId } });
    if (q.from) and.push({ paymentDate: { gte: parseDateOnly(q.from) } });
    if (q.to) and.push({ paymentDate: { lte: parseDateOnly(q.to) } });
    const where = and.length ? { AND: and } : {};

    const [items, total] = await this.prisma.$transaction([
      this.prisma.customerPayment.findMany({
        where,
        select: PAYMENT_SELECT,
        orderBy: [{ paymentDate: 'desc' }, { createdAt: 'desc' }],
        ...paginate(q),
      }),
      this.prisma.customerPayment.count({ where }),
    ]);
    return { items, total, page: q.page, pageSize: q.pageSize };
  }

  async create(dto: CreatePaymentDto, userId: string) {
    const settled = round2(dto.amount + (dto.tdsAmount ?? 0));
    if (settled <= 0) throw new BadRequestException('Enter the amount received');

    return this.prisma.$transaction(async (tx) => {
      const invoice = await tx.invoice.findUnique({
        where: { id: dto.invoiceId },
        select: { id: true, status: true, totalAmount: true, amountReceived: true },
      });
      if (!invoice) throw new NotFoundException('Invoice not found');
      if (invoice.status !== InvoiceStatus.APPROVED) {
        throw new ConflictException('Payments can be recorded only against approved invoices');
      }
      const balance = round2(toNum(invoice.totalAmount) - toNum(invoice.amountReceived));
      if (settled > balance + 0.01) {
        throw new BadRequestException(`Amount + TDS is more than the balance due (Rs. ${balance.toFixed(2)})`);
      }

      const payment = await tx.customerPayment.create({
        data: {
          invoiceId: dto.invoiceId,
          paymentDate: parseDateOnly(dto.paymentDate),
          amount: round2(dto.amount),
          tdsAmount: round2(dto.tdsAmount ?? 0),
          mode: dto.mode,
          reference: dto.reference ?? '',
          note: dto.note ?? '',
          createdById: userId,
        },
        select: PAYMENT_SELECT,
      });
      await this.refreshInvoice(tx, dto.invoiceId);
      return payment;
    });
  }

  async remove(id: string) {
    const payment = await this.prisma.customerPayment.findUnique({ where: { id }, select: { invoiceId: true } });
    if (!payment) throw new NotFoundException('Payment not found');
    await this.prisma.$transaction(async (tx) => {
      await tx.customerPayment.delete({ where: { id } });
      await this.refreshInvoice(tx, payment.invoiceId);
    });
  }

  /** Received = cash/bank received + TDS deducted by the customer (both settle the invoice). */
  private async refreshInvoice(tx: Prisma.TransactionClient, invoiceId: string) {
    const [invoice, payments] = await Promise.all([
      tx.invoice.findUniqueOrThrow({ where: { id: invoiceId }, select: { totalAmount: true } }),
      tx.customerPayment.findMany({ where: { invoiceId }, select: { amount: true, tdsAmount: true } }),
    ]);
    const received = sum(payments.flatMap((p) => [p.amount, p.tdsAmount]));
    await tx.invoice.update({
      where: { id: invoiceId },
      data: { amountReceived: received, collectionStatus: collectionStatusFor(received, toNum(invoice.totalAmount)) },
    });
  }
}
