import { CollectionStatus, InvoiceStatus } from '@prisma/client';
import { round2, toNum } from '../../common/utils/money';
import { isInterState } from '../../invoices/pdf/pdf-helpers';
import { ageBucket, dateRange, daysSince, iso, periodLabel, statusLabel, total } from '../report-utils';
import { ReportDefinition } from '../report.types';

const OPEN = { status: InvoiceStatus.APPROVED, collectionStatus: { not: CollectionStatus.PAID } };

export const outstanding: ReportDefinition = {
  key: 'outstanding',
  title: 'Outstanding – Invoice Wise',
  description: 'Every approved invoice not fully paid, with age in days.',
  filters: ['date', 'customer'],
  async run({ prisma, query }) {
    const invoices = await prisma.invoice.findMany({
      where: { ...OPEN, invoiceDate: dateRange(query), customerId: query.customerId || undefined },
      include: { customer: true },
      orderBy: { invoiceDate: 'asc' },
    });
    const rows = invoices.map((i) => {
      const days = daysSince(i.invoiceDate);
      return {
        invoiceNo: i.invoiceNo,
        date: iso(i.invoiceDate),
        customer: i.customer.name,
        amount: toNum(i.totalAmount),
        received: toNum(i.amountReceived),
        balance: round2(toNum(i.totalAmount) - toNum(i.amountReceived)),
        days,
        bucket: ageBucket(days),
        status: statusLabel(i.collectionStatus),
      };
    });
    const overdue = total(rows.filter((r) => r.days > 30), (r) => r.balance);
    return {
      subtitle: periodLabel(query),
      columns: [
        { key: 'invoiceNo', header: 'Invoice No.', type: 'text', width: 18 },
        { key: 'date', header: 'Date', type: 'date', width: 12 },
        { key: 'customer', header: 'Customer', type: 'text', width: 26 },
        { key: 'amount', header: 'Invoice Amount', type: 'money', total: true },
        { key: 'received', header: 'Received', type: 'money', total: true },
        { key: 'balance', header: 'Balance', type: 'money', total: true },
        { key: 'days', header: 'Days', type: 'number' },
        { key: 'bucket', header: 'Age', type: 'text', width: 8 },
        { key: 'status', header: 'Status', type: 'text', width: 10 },
      ],
      rows,
      summary: [
        { label: 'Open invoices', value: rows.length, type: 'number' },
        { label: 'Total outstanding', value: total(rows, (r) => r.balance), type: 'money', tone: 'bad' },
        { label: 'Over 30 days', value: overdue, type: 'money', tone: overdue ? 'bad' : 'good' },
      ],
    };
  },
};

export const customerOutstanding: ReportDefinition = {
  key: 'customer-outstanding',
  title: 'Outstanding – Customer Wise',
  description: 'Total due per customer, split into ageing buckets (0-30, 31-60, 61-90, 90+ days).',
  filters: ['date', 'customer'],
  async run({ prisma, query }) {
    const invoices = await prisma.invoice.findMany({
      where: { ...OPEN, invoiceDate: dateRange(query), customerId: query.customerId || undefined },
      include: { customer: true },
    });
    type Row = { customer: string; phone: string; invoices: number; b0: number; b30: number; b60: number; b90: number; total: number };
    const map = new Map<string, Row>();
    for (const i of invoices) {
      const row = map.get(i.customerId) ?? {
        customer: i.customer.name, phone: i.customer.phone, invoices: 0, b0: 0, b30: 0, b60: 0, b90: 0, total: 0,
      };
      const balance = round2(toNum(i.totalAmount) - toNum(i.amountReceived));
      const bucket = ageBucket(daysSince(i.invoiceDate));
      const key = ({ '0-30': 'b0', '31-60': 'b30', '61-90': 'b60', '90+': 'b90' } as const)[bucket];
      row[key] = round2(row[key] + balance);
      row.total = round2(row.total + balance);
      row.invoices += 1;
      map.set(i.customerId, row);
    }
    const rows = [...map.values()].sort((a, b) => b.total - a.total);
    return {
      subtitle: query.from || query.to ? `Invoices dated ${periodLabel(query).toLowerCase()} · as on today` : 'As on today',
      columns: [
        { key: 'customer', header: 'Customer', type: 'text', width: 28 },
        { key: 'phone', header: 'Phone', type: 'text', width: 13 },
        { key: 'invoices', header: 'Invoices', type: 'number', total: true },
        { key: 'b0', header: '0-30 Days', type: 'money', total: true },
        { key: 'b30', header: '31-60 Days', type: 'money', total: true },
        { key: 'b60', header: '61-90 Days', type: 'money', total: true },
        { key: 'b90', header: '90+ Days', type: 'money', total: true },
        { key: 'total', header: 'Total Due', type: 'money', total: true },
      ],
      rows,
      summary: [
        { label: 'Customers with dues', value: rows.length, type: 'number' },
        { label: 'Total outstanding', value: total(rows, (r) => r.total), type: 'money', tone: 'bad' },
        { label: '90+ days', value: total(rows, (r) => r.b90), type: 'money', tone: 'bad' },
      ],
    };
  },
};

export const outstandingDaily: ReportDefinition = {
  key: 'outstanding-daily',
  title: 'Outstanding – Day Wise',
  description: 'Dues grouped by invoice date: how much billed on each day is still to be collected.',
  filters: ['date', 'customer'],
  async run({ prisma, query }) {
    const invoices = await prisma.invoice.findMany({
      where: { ...OPEN, invoiceDate: dateRange(query), customerId: query.customerId || undefined },
      include: { customer: { select: { name: true } } },
      orderBy: { invoiceDate: 'asc' },
    });
    type Row = { date: string | null; invoices: number; customers: Set<string>; amount: number; received: number; balance: number; days: number };
    const map = new Map<string, Row>();
    for (const i of invoices) {
      const key = iso(i.invoiceDate)!;
      const row = map.get(key) ?? { date: key, invoices: 0, customers: new Set(), amount: 0, received: 0, balance: 0, days: daysSince(i.invoiceDate) };
      row.invoices += 1;
      row.customers.add(i.customer.name);
      row.amount = round2(row.amount + toNum(i.totalAmount));
      row.received = round2(row.received + toNum(i.amountReceived));
      row.balance = round2(row.amount - row.received);
      map.set(key, row);
    }
    const rows = [...map.values()].map(({ customers, ...r }) => ({ ...r, customers: [...customers].join(', ') }));
    const overdue = total(rows.filter((r) => r.days > 30), (r) => r.balance);
    return {
      subtitle: periodLabel(query),
      columns: [
        { key: 'date', header: 'Invoice Date', type: 'date', width: 12 },
        { key: 'invoices', header: 'Invoices', type: 'number', total: true },
        { key: 'customers', header: 'Customers', type: 'text', width: 34 },
        { key: 'amount', header: 'Invoice Amount', type: 'money', total: true },
        { key: 'received', header: 'Received', type: 'money', total: true },
        { key: 'balance', header: 'Balance', type: 'money', total: true },
        { key: 'days', header: 'Days', type: 'number' },
      ],
      rows,
      summary: [
        { label: 'Days with dues', value: rows.length, type: 'number' },
        { label: 'Total outstanding', value: total(rows, (r) => r.balance), type: 'money', tone: 'bad' },
        { label: 'Over 30 days', value: overdue, type: 'money', tone: overdue ? 'bad' : 'good' },
      ],
    };
  },
};

export const collections: ReportDefinition = {
  key: 'collections',
  title: 'Collections',
  description: 'Payments received from customers in the period, including TDS deducted.',
  filters: ['date', 'customer'],
  async run({ prisma, query }) {
    const payments = await prisma.customerPayment.findMany({
      where: {
        paymentDate: dateRange(query),
        invoice: query.customerId ? { customerId: query.customerId } : undefined,
      },
      include: { invoice: { include: { customer: true } } },
      orderBy: { paymentDate: 'asc' },
    });
    const rows = payments.map((p) => ({
      date: iso(p.paymentDate),
      customer: p.invoice.customer.name,
      invoiceNo: p.invoice.invoiceNo,
      mode: p.mode,
      reference: p.reference,
      amount: toNum(p.amount),
      tds: toNum(p.tdsAmount),
      settled: round2(toNum(p.amount) + toNum(p.tdsAmount)),
    }));
    return {
      subtitle: periodLabel(query),
      columns: [
        { key: 'date', header: 'Date', type: 'date', width: 12 },
        { key: 'customer', header: 'Customer', type: 'text', width: 26 },
        { key: 'invoiceNo', header: 'Invoice No.', type: 'text', width: 18 },
        { key: 'mode', header: 'Mode', type: 'text', width: 13 },
        { key: 'reference', header: 'Reference', type: 'text', width: 18 },
        { key: 'amount', header: 'Received', type: 'money', total: true },
        { key: 'tds', header: 'TDS', type: 'money', total: true },
        { key: 'settled', header: 'Total Settled', type: 'money', total: true },
      ],
      rows,
      summary: [
        { label: 'Payments', value: rows.length, type: 'number' },
        { label: 'Received', value: total(rows, (r) => r.amount), type: 'money', tone: 'good' },
        { label: 'TDS', value: total(rows, (r) => r.tds), type: 'money' },
      ],
    };
  },
};

export const gstRegister: ReportDefinition = {
  key: 'gst-register',
  title: 'GST Sales Register',
  description: 'Approved invoices with CGST / SGST / IGST split – ready for GST filing.',
  filters: ['date', 'customer'],
  // Client: not needed for now. Still reachable at /reports/gst-register for the CA.
  hidden: true,
  async run({ prisma, query }) {
    const [settings, invoices] = await Promise.all([
      prisma.setting.upsert({ where: { id: 1 }, update: {}, create: { id: 1 } }),
      prisma.invoice.findMany({
        where: { status: InvoiceStatus.APPROVED, invoiceDate: dateRange(query), customerId: query.customerId || undefined },
        include: { customer: true },
        orderBy: [{ invoiceDate: 'asc' }, { invoiceNo: 'asc' }],
      }),
    ]);
    const rows = invoices.map((i) => {
      const gst = toNum(i.gstAmount);
      const inter = isInterState(settings, i.customer);
      const cgst = inter ? 0 : round2(gst / 2);
      return {
        invoiceNo: i.invoiceNo,
        date: iso(i.invoiceDate),
        customer: i.customer.name,
        gstin: i.customer.gstin,
        state: i.customer.state,
        rcm: i.reverseCharge ? 'Yes' : 'No',
        taxable: toNum(i.taxableAmount),
        cgst,
        sgst: inter ? 0 : round2(gst - cgst),
        igst: inter ? gst : 0,
        invoiceValue: round2(toNum(i.taxableAmount) + gst),
      };
    });
    return {
      subtitle: periodLabel(query),
      columns: [
        { key: 'invoiceNo', header: 'Invoice No.', type: 'text', width: 18 },
        { key: 'date', header: 'Date', type: 'date', width: 12 },
        { key: 'customer', header: 'Customer', type: 'text', width: 26 },
        { key: 'gstin', header: 'GSTIN', type: 'text', width: 17 },
        { key: 'state', header: 'State', type: 'text', width: 14 },
        { key: 'rcm', header: 'RCM', type: 'text', width: 6 },
        { key: 'taxable', header: 'Taxable', type: 'money', total: true },
        { key: 'cgst', header: 'CGST', type: 'money', total: true },
        { key: 'sgst', header: 'SGST', type: 'money', total: true },
        { key: 'igst', header: 'IGST', type: 'money', total: true },
        { key: 'invoiceValue', header: 'Invoice Value', type: 'money', total: true },
      ],
      rows,
      summary: [
        { label: 'Invoices', value: rows.length, type: 'number' },
        { label: 'Taxable value', value: total(rows, (r) => r.taxable), type: 'money' },
        { label: 'Total GST', value: total(rows, (r) => r.cgst + r.sgst + r.igst), type: 'money' },
      ],
    };
  },
};
