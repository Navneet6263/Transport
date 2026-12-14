import { PaymentStatus, PodStatus } from '@prisma/client';
import { round2, toNum } from '../../common/utils/money';
import { dateRange, iso, periodLabel, statusLabel, total } from '../report-utils';
import { ReportDefinition } from '../report.types';

export const transporterPayments: ReportDefinition = {
  key: 'transporter-payments',
  title: 'Transporter Payments',
  description: 'Freight, advance and balance per LR – filter by advance, balance or POD status.',
  filters: ['date', 'transporter', 'advanceStatus', 'balanceStatus', 'podStatus'],
  async run({ prisma, query }) {
    const lrs = await prisma.consignment.findMany({
      where: {
        consignmentDate: dateRange(query),
        transporterId: query.transporterId || undefined,
        advanceStatus: query.advanceStatus,
        balanceStatus: query.balanceStatus,
        podStatus: query.podStatus,
      },
      include: { transporter: true },
      orderBy: [{ transporter: { name: 'asc' } }, { consignmentDate: 'asc' }],
    });
    const rows = lrs.map((c) => {
      const freight = toNum(c.freight);
      const advance = toNum(c.advance);
      return {
        transporter: c.transporter.name,
        date: iso(c.consignmentDate),
        lrNo: c.lrNo,
        route: `${c.fromLocation} → ${c.toLocation}`,
        destination: c.actualDestination,
        vehicle: c.vehicleNo,
        freight,
        advance,
        advanceStatus: statusLabel(c.advanceStatus),
        advancePaidOn: iso(c.advancePaidOn),
        balance: round2(freight - advance),
        balanceStatus: statusLabel(c.balanceStatus),
        balancePaidOn: iso(c.balancePaidOn),
        pod: statusLabel(c.podStatus),
      };
    });
    const balanceDue = total(
      lrs.filter((c) => c.balanceStatus === PaymentStatus.UNPAID),
      (c) => toNum(c.freight) - toNum(c.advance),
    );
    const advanceDue = total(
      lrs.filter((c) => c.advanceStatus === PaymentStatus.UNPAID),
      (c) => toNum(c.advance),
    );
    return {
      subtitle: periodLabel(query),
      columns: [
        { key: 'transporter', header: 'Transporter', type: 'text', width: 22 },
        { key: 'date', header: 'Date', type: 'date', width: 12 },
        { key: 'lrNo', header: 'LR No.', type: 'text', width: 14 },
        { key: 'route', header: 'Route', type: 'text', width: 24 },
        { key: 'destination', header: 'Actual Destination', type: 'text', width: 18 },
        { key: 'vehicle', header: 'Vehicle', type: 'text', width: 13 },
        { key: 'freight', header: 'Freight', type: 'money', total: true },
        { key: 'advance', header: 'Advance', type: 'money', total: true },
        { key: 'advanceStatus', header: 'Advance Status', type: 'text', width: 12 },
        { key: 'advancePaidOn', header: 'Advance Paid On', type: 'date', width: 13 },
        { key: 'balance', header: 'Balance', type: 'money', total: true },
        { key: 'balanceStatus', header: 'Balance Status', type: 'text', width: 12 },
        { key: 'balancePaidOn', header: 'Balance Paid On', type: 'date', width: 13 },
        { key: 'pod', header: 'POD', type: 'text', width: 13 },
      ],
      rows,
      summary: [
        { label: 'Trips', value: rows.length, type: 'number' },
        { label: 'Total freight', value: total(rows, (r) => r.freight), type: 'money' },
        { label: 'Advance due', value: advanceDue, type: 'money', tone: advanceDue ? 'warn' : 'good' },
        { label: 'Balance due', value: balanceDue, type: 'money', tone: balanceDue ? 'bad' : 'good' },
      ],
    };
  },
};

export const transporterSummary: ReportDefinition = {
  key: 'transporter-summary',
  title: 'Transporter Summary',
  description: 'One line per transporter: trips, freight, what is paid and what is still due.',
  filters: ['date', 'transporter'],
  async run({ prisma, query }) {
    const lrs = await prisma.consignment.findMany({
      where: { consignmentDate: dateRange(query), transporterId: query.transporterId || undefined },
      include: { transporter: true },
    });

    const byTransporter = new Map<string, { name: string; phone: string; lrs: typeof lrs }>();
    for (const c of lrs) {
      const entry = byTransporter.get(c.transporterId) ?? { name: c.transporter.name, phone: c.transporter.phone, lrs: [] };
      entry.lrs.push(c);
      byTransporter.set(c.transporterId, entry);
    }

    const rows = [...byTransporter.values()]
      .map(({ name, phone, lrs: list }) => {
        const freight = total(list, (c) => toNum(c.freight));
        const paid = total(list, (c) =>
          (c.advanceStatus === PaymentStatus.PAID ? toNum(c.advance) : 0) +
          (c.balanceStatus === PaymentStatus.PAID ? toNum(c.freight) - toNum(c.advance) : 0),
        );
        return {
          transporter: name,
          phone,
          trips: list.length,
          freight,
          paid,
          due: round2(freight - paid),
          podPending: list.filter((c) => c.podStatus === PodStatus.NOT_RECEIVED).length,
        };
      })
      .sort((a, b) => b.due - a.due);

    return {
      subtitle: periodLabel(query),
      columns: [
        { key: 'transporter', header: 'Transporter', type: 'text', width: 26 },
        { key: 'phone', header: 'Phone', type: 'text', width: 13 },
        { key: 'trips', header: 'Trips', type: 'number', total: true },
        { key: 'freight', header: 'Total Freight', type: 'money', total: true },
        { key: 'paid', header: 'Paid', type: 'money', total: true },
        { key: 'due', header: 'Due', type: 'money', total: true },
        { key: 'podPending', header: 'POD Pending', type: 'number', total: true },
      ],
      rows,
      summary: [
        { label: 'Transporters', value: rows.length, type: 'number' },
        { label: 'Freight', value: total(rows, (r) => r.freight), type: 'money' },
        { label: 'Paid', value: total(rows, (r) => r.paid), type: 'money', tone: 'good' },
        { label: 'Due', value: total(rows, (r) => r.due), type: 'money', tone: 'bad' },
      ],
    };
  },
};
