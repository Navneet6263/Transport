import { PodStatus, Prisma, Role } from '@prisma/client';
import { round2, toNum } from '../../common/utils/money';
import { formatVehicle } from '../../common/utils/vehicle';
import { dateRange, daysSince, iso, periodLabel, statusLabel, total } from '../report-utils';
import { ReportDefinition, ReportQueryDto } from '../report.types';

function tripWhere(q: ReportQueryDto): Prisma.ConsignmentWhereInput {
  return {
    consignmentDate: dateRange(q),
    customerId: q.customerId || undefined,
    transporterId: q.transporterId || undefined,
  };
}

export const tripRegister: ReportDefinition = {
  key: 'trips',
  title: 'Consignment Register',
  description: 'Every LR loaded in the period with billing amounts and invoice status.',
  filters: ['date', 'customer', 'transporter'],
  async run({ prisma, query }) {
    const lrs = await prisma.consignment.findMany({
      where: tripWhere(query),
      include: { customer: true, transporter: true, invoice: { select: { invoiceNo: true } } },
      orderBy: [{ consignmentDate: 'asc' }, { lrNo: 'asc' }],
    });
    const rows = lrs.map((c) => ({
      date: iso(c.consignmentDate),
      lrNo: [c.lrNo, ...c.extraLrNos].join(', '),
      route: `${c.fromLocation} → ${c.toLocation}`,
      material: c.materialType,
      loadType: c.loadType,
      vehicle: formatVehicle(c.vehicleNo),
      customer: c.customer.name,
      transporter: c.transporter.name,
      taxable: toNum(c.taxableAmount),
      gst: toNum(c.gstAmount),
      total: toNum(c.totalAmount),
      invoice: c.invoice?.invoiceNo ?? 'Not invoiced',
    }));
    return {
      subtitle: periodLabel(query),
      columns: [
        { key: 'date', header: 'Date', type: 'date', width: 12 },
        { key: 'lrNo', header: 'LR No.', type: 'text', width: 14 },
        { key: 'route', header: 'Route', type: 'text', width: 26 },
        { key: 'material', header: 'Material', type: 'text', width: 16 },
        { key: 'loadType', header: 'Load', type: 'text', width: 10 },
        { key: 'vehicle', header: 'Vehicle', type: 'text', width: 13 },
        { key: 'customer', header: 'Bill to Party', type: 'text', width: 24 },
        { key: 'transporter', header: 'Transporter', type: 'text', width: 22 },
        { key: 'taxable', header: 'Taxable', type: 'money', total: true },
        { key: 'gst', header: 'GST', type: 'money', total: true },
        { key: 'total', header: 'Total', type: 'money', total: true },
        { key: 'invoice', header: 'Invoice', type: 'text', width: 16 },
      ],
      rows,
      summary: [
        { label: 'Consignments', value: rows.length, type: 'number' },
        { label: 'Billing (taxable)', value: total(rows, (r) => r.taxable), type: 'money' },
        { label: 'Not invoiced', value: rows.filter((r) => r.invoice === 'Not invoiced').length, type: 'number', tone: 'warn' },
      ],
    };
  },
};

export const podPending: ReportDefinition = {
  key: 'pod-pending',
  title: 'POD Pending',
  description: 'LRs whose original POD from the transporter has not been received yet, oldest first.',
  filters: ['date', 'customer', 'transporter'],
  async run({ prisma, query }) {
    const lrs = await prisma.consignment.findMany({
      where: { ...tripWhere(query), podStatus: PodStatus.NOT_RECEIVED },
      include: { customer: true, transporter: true },
      orderBy: { consignmentDate: 'asc' },
    });
    const rows = lrs.map((c) => ({
      date: iso(c.consignmentDate),
      lrNo: c.lrNo,
      route: `${c.fromLocation} → ${c.toLocation}`,
      vehicle: formatVehicle(c.vehicleNo),
      transporter: c.transporter.name,
      phone: c.transporter.phone,
      customer: c.customer.name,
      dealerPod: statusLabel(c.dealerPodStatus),
      days: daysSince(c.consignmentDate),
    }));
    return {
      subtitle: periodLabel(query),
      columns: [
        { key: 'date', header: 'Date', type: 'date', width: 12 },
        { key: 'lrNo', header: 'LR No.', type: 'text', width: 14 },
        { key: 'route', header: 'Route', type: 'text', width: 26 },
        { key: 'vehicle', header: 'Vehicle', type: 'text', width: 13 },
        { key: 'transporter', header: 'Transporter', type: 'text', width: 22 },
        { key: 'phone', header: 'Phone', type: 'text', width: 13 },
        { key: 'customer', header: 'Bill to Party', type: 'text', width: 24 },
        { key: 'dealerPod', header: 'Dealer POD', type: 'text', width: 13 },
        { key: 'days', header: 'Days Pending', type: 'number' },
      ],
      rows,
      summary: [
        { label: 'PODs pending', value: rows.length, type: 'number', tone: rows.length ? 'warn' : 'good' },
        { label: 'Older than 15 days', value: rows.filter((r) => r.days > 15).length, type: 'number', tone: 'bad' },
      ],
    };
  },
};

export const profitReport: ReportDefinition = {
  key: 'profit',
  title: 'Profit & Margin',
  description: 'Billing vs. amount paid to transporters (freight + extra charges), per LR. Visible to admins only.',
  filters: ['date', 'customer', 'transporter'],
  roles: [Role.ADMIN],
  async run({ prisma, query }) {
    const lrs = await prisma.consignment.findMany({
      where: tripWhere(query),
      include: { customer: true, transporter: true },
      orderBy: { consignmentDate: 'asc' },
    });
    const rows = lrs.map((c) => {
      const billed = toNum(c.taxableAmount);
      const freight = toNum(c.transporterPayable);
      const margin = round2(billed - freight);
      return {
        date: iso(c.consignmentDate),
        lrNo: c.lrNo,
        customer: c.customer.name,
        transporter: c.transporter.name,
        billed,
        freight,
        margin,
        marginPct: billed ? round2((margin / billed) * 100) : 0,
      };
    });
    const billed = total(rows, (r) => r.billed);
    const margin = total(rows, (r) => r.margin);
    return {
      subtitle: periodLabel(query),
      columns: [
        { key: 'date', header: 'Date', type: 'date', width: 12 },
        { key: 'lrNo', header: 'LR No.', type: 'text', width: 14 },
        { key: 'customer', header: 'Bill to Party', type: 'text', width: 24 },
        { key: 'transporter', header: 'Transporter', type: 'text', width: 22 },
        { key: 'billed', header: 'Billed (taxable)', type: 'money', total: true },
        { key: 'freight', header: 'Paid to Transporter', type: 'money', total: true },
        { key: 'margin', header: 'Margin', type: 'money', total: true },
        { key: 'marginPct', header: 'Margin %', type: 'percent' },
      ],
      rows,
      summary: [
        { label: 'Billed', value: billed, type: 'money' },
        { label: 'Paid to transporters', value: total(rows, (r) => r.freight), type: 'money' },
        { label: 'Margin', value: margin, type: 'money', tone: margin >= 0 ? 'good' : 'bad' },
        { label: 'Margin %', value: billed ? round2((margin / billed) * 100) : 0, type: 'percent' },
      ],
    };
  },
};
