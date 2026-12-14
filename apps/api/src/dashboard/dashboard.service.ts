import { Injectable } from '@nestjs/common';
import { CollectionStatus, InvoiceStatus, PaymentStatus, PodStatus, Prisma, Role } from '@prisma/client';
import { AuthUser } from '../common/decorators/auth.decorators';
import { startOfTodayUtc } from '../common/utils/dates';
import { round2, toNum } from '../common/utils/money';
import { CONSIGNMENT_LIST_SELECT } from '../consignments/consignment-filters';
import { PrismaService } from '../prisma/prisma.service';

const MONTHS = 6;

@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async summary(user: AuthUser) {
    const today = startOfTodayUtc();
    const monthStart = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1));
    const chartStart = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - (MONTHS - 1), 1));
    const p = this.prisma;

    const [
      tripsToday,
      monthAgg,
      openInvoices,
      unpaidAdvance,
      unpaidBalance,
      podPending,
      pendingApproval,
      notInvoiced,
      recent,
      chartRows,
    ] = await Promise.all([
      p.consignment.count({ where: { consignmentDate: today } }),
      p.consignment.aggregate({
        where: { consignmentDate: { gte: monthStart } },
        _count: true,
        _sum: { taxableAmount: true, freight: true },
      }),
      p.invoice.findMany({
        where: { status: InvoiceStatus.APPROVED, collectionStatus: { not: CollectionStatus.PAID } },
        select: { totalAmount: true, amountReceived: true, customer: { select: { id: true, name: true } } },
      }),
      p.consignment.aggregate({ where: { advanceStatus: PaymentStatus.UNPAID }, _sum: { advance: true } }),
      p.consignment.findMany({
        where: { balanceStatus: PaymentStatus.UNPAID },
        select: { freight: true, advance: true },
      }),
      p.consignment.count({ where: { podStatus: PodStatus.NOT_RECEIVED } }),
      p.invoice.count({ where: { status: InvoiceStatus.PENDING_APPROVAL } }),
      p.consignment.count({ where: { invoiceId: null } }),
      p.consignment.findMany({
        select: CONSIGNMENT_LIST_SELECT,
        orderBy: [{ consignmentDate: 'desc' }, { createdAt: 'desc' }],
        take: 8,
      }),
      p.consignment.findMany({
        where: { consignmentDate: { gte: chartStart } },
        select: { consignmentDate: true, taxableAmount: true, freight: true },
      }),
    ]);

    // Outstanding per customer → total + top 5.
    const dues = new Map<string, { name: string; due: number }>();
    for (const inv of openInvoices) {
      const due = toNum(inv.totalAmount) - toNum(inv.amountReceived);
      const cur = dues.get(inv.customer.id) ?? { name: inv.customer.name, due: 0 };
      cur.due = round2(cur.due + due);
      dues.set(inv.customer.id, cur);
    }
    const outstanding = round2([...dues.values()].reduce((a, d) => a + d.due, 0));
    const transporterDue = round2(
      toNum(unpaidAdvance._sum.advance) + unpaidBalance.reduce((a, c) => a + toNum(c.freight) - toNum(c.advance), 0),
    );

    const isAdmin = user.role === Role.ADMIN;
    const billing = round2(toNum(monthAgg._sum.taxableAmount));
    const freight = round2(toNum(monthAgg._sum.freight));

    return {
      kpis: {
        tripsToday,
        tripsThisMonth: monthAgg._count,
        billingThisMonth: billing,
        outstanding,
        transporterDue,
        podPending,
        pendingApproval,
        notInvoiced,
        marginThisMonth: isAdmin ? round2(billing - freight) : null,
      },
      chart: buildChart(chartRows, chartStart, isAdmin),
      topDues: [...dues.values()].sort((a, b) => b.due - a.due).slice(0, 5),
      recent,
    };
  }
}

function buildChart(
  rows: Array<{ consignmentDate: Date; taxableAmount: Prisma.Decimal; freight: Prisma.Decimal }>,
  start: Date,
  includeFreight: boolean,
) {
  const months = Array.from({ length: MONTHS }, (_, i) => {
    const d = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + i, 1));
    return {
      key: `${d.getUTCFullYear()}-${d.getUTCMonth()}`,
      label: d.toLocaleString('en-IN', { month: 'short', timeZone: 'UTC' }),
      billing: 0,
      freight: 0 as number | null,
      trips: 0,
    };
  });
  const index = new Map(months.map((m, i) => [m.key, i]));
  for (const r of rows) {
    const i = index.get(`${r.consignmentDate.getUTCFullYear()}-${r.consignmentDate.getUTCMonth()}`);
    if (i === undefined) continue;
    months[i].billing = round2(months[i].billing + toNum(r.taxableAmount));
    months[i].freight = round2((months[i].freight ?? 0) + toNum(r.freight));
    months[i].trips += 1;
  }
  return months.map(({ key: _key, ...m }) => ({ ...m, freight: includeFreight ? m.freight : null }));
}
