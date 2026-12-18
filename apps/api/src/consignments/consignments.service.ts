import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PaymentStatus, PodStatus, Prisma } from '@prisma/client';
import { Paginated, paginate } from '../common/dto/list-query.dto';
import { parseDateOnly, startOfTodayUtc } from '../common/utils/dates';
import { computeCharges, round2, toNum, transporterPayable } from '../common/utils/money';
import { normaliseVehicle } from '../common/utils/vehicle';
import { recalculateInvoice } from '../invoices/invoice-totals';
import { LookupsService, normaliseLabel } from '../lookups/lookups.service';
import { PrismaService } from '../prisma/prisma.service';
import { SettingsService } from '../settings/settings.service';
import { DocumentsService } from '../documents/documents.service';
import { buildConsignmentWhere, CONSIGNMENT_LIST_SELECT, LOCKED_INVOICE_STATUSES } from './consignment-filters';
import { ConsignmentDto, ConsignmentListQueryDto, TransporterPaymentDto } from './consignments.dto';

const DETAIL_INCLUDE = {
  customer: true,
  transporter: true,
  invoice: { select: { id: true, invoiceNo: true, status: true, invoiceDate: true } },
  createdBy: { select: { id: true, name: true } },
  documents: {
    orderBy: { createdAt: 'asc' },
    select: { id: true, type: true, originalName: true, mimeType: true, size: true, createdAt: true },
  },
} satisfies Prisma.ConsignmentInclude;

@Injectable()
export class ConsignmentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settings: SettingsService,
    private readonly lookups: LookupsService,
    private readonly documents: DocumentsService,
  ) {}

  async list(query: ConsignmentListQueryDto): Promise<Paginated<unknown>> {
    const where = buildConsignmentWhere(query);
    const [items, total] = await this.prisma.$transaction([
      this.prisma.consignment.findMany({
        where,
        select: CONSIGNMENT_LIST_SELECT,
        orderBy: [{ consignmentDate: 'desc' }, { createdAt: 'desc' }],
        ...paginate(query),
      }),
      this.prisma.consignment.count({ where }),
    ]);
    return { items, total, page: query.page, pageSize: query.pageSize };
  }

  async get(id: string) {
    const c = await this.prisma.consignment.findUnique({ where: { id }, include: DETAIL_INCLUDE });
    if (!c) throw new NotFoundException('LR not found');
    return c;
  }

  /** Used by "Generate Invoice" – typing an LR No. pulls every detail entered on Daily Vehicle Loaded. */
  async getByLr(lrNo: string) {
    const lr = lrNo.replace(/\s+/g, '').toUpperCase();
    const c = await this.prisma.consignment.findFirst({
      where: { OR: [{ lrNo: lr }, { extraLrNos: { has: lr } }] },
      include: DETAIL_INCLUDE,
    });
    if (!c) throw new NotFoundException(`No LR found with number ${lrNo}`);
    return c;
  }

  async create(dto: ConsignmentDto, userId: string) {
    await this.assertParties(dto.customerId, dto.transporterId);
    await this.assertLrNumbersFree(dto);
    this.assertAdvance(transporterPayable(dto), dto.advance ?? 0);
    const { gstRate } = await this.settings.get();
    const rate = toNum(gstRate);

    try {
      return await this.prisma.$transaction(async (tx) => {
        await this.lookups.rememberMaterial(dto.materialType, tx);
        await this.lookups.rememberLoadType(dto.loadType, tx);
        return tx.consignment.create({
          data: {
            ...this.toData(dto),
            gstRate: rate,
            ...computeCharges(dto, rate),
            createdById: userId,
          },
          include: DETAIL_INCLUDE,
        });
      });
    } catch (e) {
      throw mapUniqueError(e);
    }
  }

  async update(id: string, dto: ConsignmentDto) {
    const existing = await this.prisma.consignment.findUnique({
      where: { id },
      include: { invoice: { select: { status: true } } },
    });
    if (!existing) throw new NotFoundException('LR not found');
    if (existing.invoice && LOCKED_INVOICE_STATUSES.includes(existing.invoice.status)) {
      throw new ConflictException('This LR is on an invoice that is approved or awaiting approval, so it cannot be edited');
    }
    if (existing.invoiceId && existing.customerId !== dto.customerId) {
      throw new ConflictException('Remove this LR from its invoice before changing the Bill to Party');
    }
    await this.assertParties(dto.customerId, dto.transporterId);
    await this.assertLrNumbersFree(dto, id);
    this.assertAdvance(transporterPayable(dto), dto.advance ?? 0);
    const rate = toNum(existing.gstRate);

    try {
      return await this.prisma.$transaction(async (tx) => {
        await this.lookups.rememberMaterial(dto.materialType, tx);
        await this.lookups.rememberLoadType(dto.loadType, tx);
        const updated = await tx.consignment.update({
          where: { id },
          data: { ...this.toData(dto), ...computeCharges(dto, rate) },
          include: DETAIL_INCLUDE,
        });
        if (existing.invoiceId) await recalculateInvoice(tx, existing.invoiceId);
        return updated;
      });
    } catch (e) {
      throw mapUniqueError(e);
    }
  }

  /** Transporter Wise Details: record advance / balance payments to the vehicle owner. */
  async updateTransporterPayment(id: string, dto: TransporterPaymentDto) {
    const c = await this.prisma.consignment.findUnique({ where: { id } });
    if (!c) throw new NotFoundException('LR not found');

    const advance = dto.advance ?? toNum(c.advance);
    this.assertAdvance(toNum(c.transporterPayable), advance);

    const advanceStatus = dto.advanceStatus ?? c.advanceStatus;
    const balanceStatus = dto.balanceStatus ?? c.balanceStatus;
    const podStatus = dto.podStatus ?? c.podStatus;
    const dealerPodStatus = dto.dealerPodStatus ?? c.dealerPodStatus;

    // Client rule: the balance is paid only after the transporter's original POD is in hand.
    if (balanceStatus === PaymentStatus.PAID && c.balanceStatus !== PaymentStatus.PAID && podStatus !== PodStatus.RECEIVED) {
      throw new BadRequestException('Balance cannot be paid until the original POD from the transporter is received');
    }

    return this.prisma.consignment.update({
      where: { id },
      data: {
        advance,
        advanceStatus,
        advancePaidOn: paidOn(advanceStatus, dto.advancePaidOn, c.advancePaidOn),
        balanceStatus,
        balancePaidOn: paidOn(balanceStatus, dto.balancePaidOn, c.balancePaidOn),
        podStatus,
        dealerPodStatus,
      },
      select: CONSIGNMENT_LIST_SELECT,
    });
  }

  async remove(id: string) {
    const c = await this.prisma.consignment.findUnique({ where: { id }, select: { invoiceId: true } });
    if (!c) throw new NotFoundException('LR not found');
    if (c.invoiceId) throw new ConflictException('Remove this LR from its invoice before deleting it');
    await this.documents.deleteAllForConsignment(id);
    await this.prisma.consignment.delete({ where: { id } });
  }

  private toData(dto: ConsignmentDto) {
    return {
      lrNo: dto.lrNo,
      extraLrNos: [...new Set(dto.extraLrNos ?? [])].filter((n) => n !== dto.lrNo),
      consignmentDate: parseDateOnly(dto.consignmentDate),
      fromLocation: dto.fromLocation,
      toLocation: dto.toLocation,
      actualDestination: dto.actualDestination ?? '',
      materialType: normaliseLabel(dto.materialType),
      loadType: normaliseLabel(dto.loadType),
      extraRemark: dto.extraRemark ?? '',
      consignorName: dto.consignorName,
      consigneeName: dto.consigneeName,
      consignorInvoiceNos: dto.consignorInvoiceNos.map((s) => s.trim()).filter(Boolean),
      internalNo: dto.internalNo ?? '',
      invoiceNote: (dto.invoiceNote ?? '').replace(/\r\n/g, '\n'),
      srlRate: dto.srlRate,
      srlRateRemark: dto.srlRateRemark ?? '',
      extraCharges: dto.extraCharges ?? 0,
      extraChargesRemark: dto.extraChargesRemark ?? '',
      detentionCharges: dto.detentionCharges ?? 0,
      detentionRemark: dto.detentionRemark ?? '',
      changeDeliveryCharges: dto.changeDeliveryCharges ?? 0,
      changeDeliveryRemark: dto.changeDeliveryRemark ?? '',
      unloadingCharges: dto.unloadingCharges ?? 0,
      unloadingRemark: dto.unloadingRemark ?? '',
      customerId: dto.customerId,
      transporterId: dto.transporterId,
      vehicleNo: normaliseVehicle(dto.vehicleNo),
      freight: round2(dto.freight),
      transporterDetention: round2(dto.transporterDetention ?? 0),
      transporterUnloading: round2(dto.transporterUnloading ?? 0),
      transporterExtraRun: round2(dto.transporterExtraRun ?? 0),
      transporterPayable: transporterPayable(dto),
      advance: round2(dto.advance ?? 0),
    };
  }

  private async assertParties(customerId: string, transporterId: string) {
    const [customer, transporter] = await Promise.all([
      this.prisma.customer.findUnique({ where: { id: customerId }, select: { id: true } }),
      this.prisma.transporter.findUnique({ where: { id: transporterId }, select: { id: true } }),
    ]);
    if (!customer) throw new BadRequestException('Selected Bill to Party does not exist');
    if (!transporter) throw new BadRequestException('Selected transporter does not exist');
  }

  private assertAdvance(payable: number, advance: number) {
    if (advance > payable) throw new BadRequestException('Advance cannot be more than the amount payable to the transporter');
  }

  /** The main LR No. and any extra LR numbers must not be used on another consignment. */
  private async assertLrNumbersFree(dto: ConsignmentDto, selfId?: string) {
    const numbers = [dto.lrNo, ...(dto.extraLrNos ?? [])];
    const clash = await this.prisma.consignment.findFirst({
      where: {
        id: selfId ? { not: selfId } : undefined,
        OR: [{ lrNo: { in: numbers } }, { extraLrNos: { hasSome: numbers } }],
      },
      select: { lrNo: true, extraLrNos: true },
    });
    if (!clash) return;
    const used = numbers.find((n) => n === clash.lrNo || clash.extraLrNos.includes(n));
    throw new ConflictException(`LR No. ${used} is already used on LR ${clash.lrNo}`);
  }
}

function paidOn(status: PaymentStatus, requested: string | null | undefined, current: Date | null): Date | null {
  if (status === PaymentStatus.UNPAID) return null;
  if (requested) return parseDateOnly(requested);
  return current ?? startOfTodayUtc();
}

function mapUniqueError(e: unknown) {
  if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
    return new ConflictException('An LR with this number already exists');
  }
  return e;
}
