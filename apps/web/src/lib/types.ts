export type Role = 'ADMIN' | 'MANAGER';
export type PaymentStatus = 'UNPAID' | 'PAID';
export type PodStatus = 'NOT_RECEIVED' | 'RECEIVED';
export type DocumentType = 'POD' | 'MAIL_COPY' | 'LOADING_SLIP' | 'OTHER';
export type InvoiceStatus = 'DRAFT' | 'PENDING_APPROVAL' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
export type CollectionStatus = 'UNPAID' | 'PARTIAL' | 'PAID';

export interface Me {
  id: string;
  name: string;
  email: string;
  role: Role;
}

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

interface PartyBase {
  id: string;
  name: string;
  phone: string;
  email: string;
  gstin: string;
  pan: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  isActive: boolean;
}

export interface BankAccount {
  bankName: string;
  accountName: string;
  accountNo: string;
  ifsc: string;
}

export interface Transporter extends PartyBase {
  ownerName: string;
  bankAccounts: BankAccount[];
  _count?: { consignments: number };
}

export interface Customer extends PartyBase {
  contactPerson: string;
  _count?: { consignments: number; invoices: number };
}

export interface Ref {
  id: string;
  name: string;
}

export interface DocumentInfo {
  id: string;
  type: DocumentType;
  originalName: string;
  mimeType: string;
  size: number;
  createdAt: string;
}

/** Row shape used by list screens. */
export interface ConsignmentRow {
  id: string;
  lrNo: string;
  extraLrNos: string[];
  consignmentDate: string;
  fromLocation: string;
  toLocation: string;
  actualDestination: string;
  materialType: string;
  loadType: string;
  vehicleNo: string;
  consignorName: string;
  consigneeName: string;
  taxableAmount: number;
  gstAmount: number;
  totalAmount: number;
  freight: number;
  transporterDetention: number;
  transporterUnloading: number;
  transporterExtraRun: number;
  /** freight + detention + unloading + extra run */
  transporterPayable: number;
  advance: number;
  advanceStatus: PaymentStatus;
  advancePaidOn: string | null;
  balanceStatus: PaymentStatus;
  balancePaidOn: string | null;
  podStatus: PodStatus;
  dealerPodStatus: PodStatus;
  customer: Ref;
  transporter: Ref & { phone: string };
  invoice: { id: string; invoiceNo: string; status: InvoiceStatus } | null;
}

export interface Consignment extends Omit<ConsignmentRow, 'customer' | 'transporter' | 'invoice'> {
  extraRemark: string;
  consignorInvoiceNos: string[];
  internalNo: string;
  invoiceNote: string;
  srlRate: number;
  srlRateRemark: string;
  extraCharges: number;
  extraChargesRemark: string;
  detentionCharges: number;
  detentionRemark: string;
  changeDeliveryCharges: number;
  changeDeliveryRemark: string;
  unloadingCharges: number;
  unloadingRemark: string;
  gstRate: number;
  customerId: string;
  transporterId: string;
  customer: Customer;
  transporter: Transporter;
  invoice: { id: string; invoiceNo: string; status: InvoiceStatus; invoiceDate: string } | null;
  createdBy: Ref;
  documents: DocumentInfo[];
  createdAt: string;
}

export interface InvoiceRow {
  id: string;
  invoiceNo: string;
  invoiceDate: string;
  status: InvoiceStatus;
  taxableAmount: number;
  gstAmount: number;
  totalAmount: number;
  amountReceived: number;
  collectionStatus: CollectionStatus;
  reverseCharge: boolean;
  isCash?: boolean;
  customer: Ref;
  createdBy: Ref;
  _count: { consignments: number };
}

export interface Payment {
  id: string;
  paymentDate: string;
  amount: number;
  tdsAmount: number;
  mode: string;
  reference: string;
  note: string;
  createdAt: string;
  createdBy: Ref;
  invoice?: { id: string; invoiceNo: string; totalAmount: number; customer: Ref };
}

export interface InvoiceDetail extends Omit<InvoiceRow, '_count' | 'customer'> {
  financialYear: string;
  gstRate: number;
  rejectionNote: string;
  approvedAt: string | null;
  approvedBy: Ref | null;
  customer: Customer;
  payments: Payment[];
  items: Array<{
    id: string;
    taxableAmount: number;
    gstAmount: number;
    totalAmount: number;
    consignment: Consignment;
  }>;
}

export interface Settings {
  companyName: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  phone: string;
  email: string;
  website: string;
  tagline: string;
  gstin: string;
  pan: string;
  bankName: string;
  bankAccountNo: string;
  bankIfsc: string;
  bankBranch: string;
  invoiceNumberStyle: 'SIMPLE' | 'PREFIX_FY';
  invoiceNextNumber: number;
  invoicePrefix: string;
  sacCode: string;
  gstRate: number;
  gstReverseCharge: boolean;
  invoiceTerms: string;
  hasLogo: boolean;
  hasSignature: boolean;
  updatedAt: string;
}

export interface UserRow {
  id: string;
  name: string;
  email: string;
  role: Role;
  isActive: boolean;
  createdAt: string;
}

export interface LookupItem {
  id: string;
  name: string;
}

export type ColumnType = 'text' | 'money' | 'date' | 'number' | 'percent';
export type ReportFilter = 'date' | 'customer' | 'transporter' | 'advanceStatus' | 'balanceStatus' | 'podStatus';

export interface ReportMeta {
  key: string;
  title: string;
  description: string;
  filters: ReportFilter[];
}

export interface ReportResult {
  key: string;
  title: string;
  subtitle: string;
  columns: Array<{ key: string; header: string; type: ColumnType; total?: boolean }>;
  rows: Array<Record<string, string | number | null>>;
  summary: Array<{ label: string; value: number; type: ColumnType; tone?: 'default' | 'good' | 'warn' | 'bad' }>;
}

export interface DashboardData {
  kpis: {
    tripsToday: number;
    tripsThisMonth: number;
    billingThisMonth: number;
    outstanding: number;
    transporterDue: number;
    podPending: number;
    pendingApproval: number;
    notInvoiced: number;
    marginThisMonth: number | null;
  };
  chart: Array<{ label: string; billing: number; freight: number | null; trips: number }>;
  topDues: Array<{ name: string; due: number }>;
  alerts: {
    podDays: number;
    dueDays: number;
    podLate: { count: number; items: Array<{ id: string; lrNo: string; transporter: string; days: number }> };
    duesLate: {
      count: number;
      amount: number;
      items: Array<{ id: string; invoiceNo: string; customer: string; days: number; due: number }>;
    };
  };
  recent: ConsignmentRow[];
}
