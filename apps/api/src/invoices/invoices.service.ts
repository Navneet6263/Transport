import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InvoiceStatus, Prisma } from '@prisma/client';
import { Paginated, paginate } from '../common/dto/list-query.dto';
import { financialYear, parseDateOnly } from '../common/utils/dates';
import { toNum } from '../common/utils/money';
import { CONSIGNMENT_LIST_SELECT } from '../consignments/consignment-filters';
import { PrismaService } from '../prisma/prisma.service';
import { SettingsService } from '../settings/settings.service';
import { nextInvoiceNumber } from './invoice-number';
import { buildInvoiceWhere, INVOICE_DETAIL_INCLUDE, INVOICE_LIST_SELECT, InvoiceDetail } from './invoice-queries';
import { recalculateInvoice } from './invoice-totals';
import { InvoiceDto, InvoiceListQueryDto } from './invoices.dto';

const EDITABLE: InvoiceStatus[] = [InvoiceStatus.DRAFT, InvoiceStatus.REJECTED];

@Injectable()
export class InvoicesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settings: SettingsService,
  ) {}

  async list(query: InvoiceListQueryDto): Promise<Paginated<unknown>> {
    const where = buildInvoiceWhere(query);
    const [items, total] = await this.prisma.$transaction([
      this.prisma.invoice.findMany({
        where,
        select: INVOICE_LIST_SELECT,
        orderBy: [{ invoiceDate: 'desc' }, { createdAt: 'desc' }],
        ...paginate(query),
      }),
      this.prisma.invoice.count({ where }),
    ]);
    return { items, total, page: query.page, pageSize: query.pageSize };
  }

  async get(id: string): Promise<InvoiceDetail> {
    const invoice = await this.prisma.invoice.findUnique({ where: { id }, include: INVOICE_DETAIL_INCLUDE });
    if (!invoice) throw new NotFoundException('Invoice not found');
    return invoice;
  }

  /** LRs of a customer that are not on any invoice yet – the picker on "Generate Invoice". */
  uninvoiced(customerId: string) {
    return this.prisma.consignment.findMany({
      where: { customerId, invoiceId: null },
      select: CONSIGNMENT_LIST_SELECT,
      orderBy: { consignmentDate: 'asc' },
    });
  }

  async create(dto: InvoiceDto, userId: string) {
    const ids = unique(dto.consignmentIds);
    const lrs = await this.loadLrs(ids);
    const customerId = this.assertSingleCustomer(lrs);
    lrs.forEach((c) => {
      if (c.invoiceId) throw new ConflictException(`LR ${c.lrNo} is already on another invoice`);
    });

    const settings = await this.settings.get();
    const invoiceDate = parseDateOnly(dto.invoiceDate);
    const fy = financialYear(invoiceDate);

    const id = await this.prisma.$transaction(async (tx) => {
      const invoiceNo = await nextInvoiceNumber(tx, settings, fy);
      const invoice = await tx.invoice.create({
        data: {
          invoiceNo,
          invoiceDate,
          financialYear: fy,
          customerId,
          gstRate: settings.gstRate,
          reverseCharge: dto.reverseCharge ?? settings.gstReverseCharge,
          isCash: dto.isCash ?? false,
          taxableAmount: 0,
          gstAmount: 0,
          totalAmount: 0,
          createdById: userId,
        },
      });
      // `invoiceId: null` in the filter guards against another user grabbing the same LR meanwhile.
      const linked = await tx.consignment.updateMany({
        where: { id: { in: ids }, invoiceId: null },
        data: { invoiceId: invoice.id },
      });
      if (linked.count !== ids.length) throw new ConflictException('Some LRs were just added to another invoice');
      await recalculateInvoice(tx, invoice.id);
      return invoice.id;
    });
    return this.get(id);
  }

  async update(id: string, dto: InvoiceDto) {
    const invoice = await this.prisma.invoice.findUnique({ where: { id } });
    if (!invoice) throw new NotFoundException('Invoice not found');
    if (!EDITABLE.includes(invoice.status)) {
      throw new ConflictException('Only draft or rejected invoices can be edited');
    }

    const invoiceDate = parseDateOnly(dto.invoiceDate);
    if (financialYear(invoiceDate) !== invoice.financialYear) {
      throw new BadRequestException(`Invoice date must stay within financial year ${invoice.financialYear}`);
    }

    const ids = unique(dto.consignmentIds);
    const lrs = await this.loadLrs(ids);
    if (this.assertSingleCustomer(lrs) !== invoice.customerId) {
      throw new BadRequestException('All LRs must belong to the same Bill to Party as this invoice');
    }
    lrs.forEach((c) => {
      if (c.invoiceId && c.invoiceId !== id) throw new ConflictException(`LR ${c.lrNo} is already on another invoice`);
    });

    await this.prisma.$transaction(async (tx) => {
      await tx.consignment.updateMany({ where: { invoiceId: id, id: { notIn: ids } }, data: { invoiceId: null } });
      const linked = await tx.consignment.updateMany({
        where: { id: { in: ids }, OR: [{ invoiceId: null }, { invoiceId: id }] },
        data: { invoiceId: id },
      });
      if (linked.count !== ids.length) throw new ConflictException('Some LRs were just added to another invoice');
      await tx.invoice.update({
        where: { id },
        data: {
          invoiceDate,
          reverseCharge: dto.reverseCharge ?? invoice.reverseCharge,
          isCash: dto.isCash ?? invoice.isCash,
        },
      });
      await recalculateInvoice(tx, id);
    });
    return this.get(id);
  }

  private async loadLrs(ids: string[]) {
    const lrs = await this.prisma.consignment.findMany({
      where: { id: { in: ids } },
      select: { id: true, lrNo: true, customerId: true, invoiceId: true },
    });
    if (lrs.length !== ids.length) throw new BadRequestException('One or more LRs were not found');
    return lrs;
  }

  private assertSingleCustomer(lrs: Array<{ customerId: string }>): string {
    const customers = new Set(lrs.map((c) => c.customerId));
    if (customers.size !== 1) {
      throw new BadRequestException('All LRs on one invoice must have the same Bill to Party');
    }
    return lrs[0].customerId;
  }
}

function unique(ids: string[]): string[] {
  return [...new Set(ids)];
}

/** Balance still to be collected on an invoice. */
export function invoiceBalance(inv: { totalAmount: Prisma.Decimal | number; amountReceived: Prisma.Decimal | number }) {
  return Math.max(0, toNum(inv.totalAmount) - toNum(inv.amountReceived));
}
