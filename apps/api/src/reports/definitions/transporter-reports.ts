import { PaymentStatus, PodStatus } from '@prisma/client';
import { round2, toNum } from '../../common/utils/money';
import { formatVehicle } from '../../common/utils/vehicle';
import { dateRange, iso, periodLabel, statusLabel, total } from '../report-utils';
import { ReportDefinition } from '../report.types';

export const transporterPayments: ReportDefinition = {
  key: 'transporter-payments',
  title: 'Transporter Payments',
  description: 'Freight, extra charges, advance and balance per LR with paid dates – filter by advance, balance or POD status.',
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
      const payable = toNum(c.transporterPayable);
      const advance = toNum(c.advance);
      return {
        transporter: c.transporter.name,
        date: iso(c.consignmentDate),
        lrNo: [c.lrNo, ...c.extraLrNos].join(', '),
        route: `${c.fromLocation} → ${c.toLocation}`,
        destination: c.actualDestination,
        vehicle: formatVehicle(c.vehicleNo),
        freight: toNum(c.freight),
        extras: round2(toNum(c.transporterDetention) + toNum(c.transporterUnloading) + toNum(c.transporterExtraRun)),
        payable,
        advance,
        advancePaidOn: c.advanceStatus === PaymentStatus.PAID ? iso(c.advancePaidOn) : null,
        balance: round2(payable - advance),
        balancePaidOn: c.balanceStatus === PaymentStatus.PAID ? iso(c.balancePaidOn) : null,
        pod: statusLabel(c.podStatus),
        dealerPod: statusLabel(c.dealerPodStatus),
      };
    });
    const balanceDue = total(
      lrs.filter((c) => c.balanceStatus === PaymentStatus.UNPAID),
      (c) => toNum(c.transporterPayable) - toNum(c.advance),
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
        { key: 'extras', header: 'Detention / Unloading / Extra Run', type: 'money', total: true, width: 16 },
        { key: 'payable', header: 'Total Payable', type: 'money', total: true },
        { key: 'advance', header: 'Advance', type: 'money', total: true },
        { key: 'advancePaidOn', header: 'Advance Payment Paid Date', type: 'date', width: 14 },
        { key: 'balance', header: 'Balance', type: 'money', total: true },
        { key: 'balancePaidOn', header: 'Balance Payment Paid Date', type: 'date', width: 14 },
        { key: 'pod', header: 'Original POD', type: 'text', width: 13 },
        { key: 'dealerPod', header: 'Dealer POD', type: 'text', width: 13 },
      ],
      rows,
      summary: [
        { label: 'Consignments', value: rows.length, type: 'number' },
        { label: 'Total payable', value: total(rows, (r) => r.payable), type: 'money' },
        { label: 'Advance due', value: advanceDue, type: 'money', tone: advanceDue ? 'warn' : 'good' },
        { label: 'Balance due', value: balanceDue, type: 'money', tone: balanceDue ? 'bad' : 'good' },
      ],
    };
  },
};

export const transporterSummary: ReportDefinition = {
  key: 'transporter-summary',
  title: 'Transporter Summary',
  description: 'One line per transporter: consignments, amount payable, what is paid and what is still due.',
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
        const freight = total(list, (c) => toNum(c.transporterPayable));
        const paid = total(list, (c) =>
          (c.advanceStatus === PaymentStatus.PAID ? toNum(c.advance) : 0) +
          (c.balanceStatus === PaymentStatus.PAID ? toNum(c.transporterPayable) - toNum(c.advance) : 0),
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
        { key: 'trips', header: 'Consignments', type: 'number', total: true },
        { key: 'freight', header: 'Total Payable', type: 'money', total: true },
        { key: 'paid', header: 'Paid', type: 'money', total: true },
        { key: 'due', header: 'Due', type: 'money', total: true },
        { key: 'podPending', header: 'POD Pending', type: 'number', total: true },
      ],
      rows,
      summary: [
        { label: 'Transporters', value: rows.length, type: 'number' },
        { label: 'Payable', value: total(rows, (r) => r.freight), type: 'money' },
        { label: 'Paid', value: total(rows, (r) => r.paid), type: 'money', tone: 'good' },
        { label: 'Due', value: total(rows, (r) => r.due), type: 'money', tone: 'bad' },
      ],
    };
  },
};
