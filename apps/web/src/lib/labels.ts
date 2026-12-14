import type { CollectionStatus, DocumentType, InvoiceStatus, PaymentStatus, PodStatus } from './types';

export type Tone = 'neutral' | 'blue' | 'green' | 'amber' | 'red';

export const INVOICE_STATUS: Record<InvoiceStatus, { label: string; tone: Tone }> = {
  DRAFT: { label: 'Draft', tone: 'neutral' },
  PENDING_APPROVAL: { label: 'Awaiting approval', tone: 'amber' },
  APPROVED: { label: 'Approved', tone: 'green' },
  REJECTED: { label: 'Rejected', tone: 'red' },
  CANCELLED: { label: 'Cancelled', tone: 'neutral' },
};

export const COLLECTION_STATUS: Record<CollectionStatus, { label: string; tone: Tone }> = {
  UNPAID: { label: 'Unpaid', tone: 'red' },
  PARTIAL: { label: 'Part paid', tone: 'amber' },
  PAID: { label: 'Paid', tone: 'green' },
};

export const PAYMENT_STATUS: Record<PaymentStatus, { label: string; tone: Tone }> = {
  UNPAID: { label: 'Unpaid', tone: 'amber' },
  PAID: { label: 'Paid', tone: 'green' },
};

export const POD_STATUS: Record<PodStatus, { label: string; tone: Tone }> = {
  NOT_RECEIVED: { label: 'POD pending', tone: 'amber' },
  RECEIVED: { label: 'POD received', tone: 'green' },
};

export const DOCUMENT_TYPES: Record<DocumentType, string> = {
  POD: 'POD (Proof of Delivery)',
  MAIL_COPY: 'Mail copy',
  LOADING_SLIP: 'Loading / Unloading slip',
  OTHER: 'Other document',
};
