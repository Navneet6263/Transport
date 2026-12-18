import type { CollectionStatus, DocumentType, InvoiceStatus, PaymentStatus, PodStatus } from './types';

export type Tone = 'neutral' | 'blue' | 'green' | 'amber' | 'red';

export const INVOICE_STATUS: Record<InvoiceStatus, { label: string; tone: Tone }> = {
  DRAFT: { label: 'Draft', tone: 'neutral' },
  PENDING_APPROVAL: { label: 'Awaiting Approval', tone: 'amber' },
  APPROVED: { label: 'Approved', tone: 'green' },
  REJECTED: { label: 'Rejected', tone: 'red' },
  CANCELLED: { label: 'Cancelled', tone: 'neutral' },
};

export const COLLECTION_STATUS: Record<CollectionStatus, { label: string; tone: Tone }> = {
  UNPAID: { label: 'Unpaid', tone: 'red' },
  PARTIAL: { label: 'Part Paid', tone: 'amber' },
  PAID: { label: 'Paid', tone: 'green' },
};

export const PAYMENT_STATUS: Record<PaymentStatus, { label: string; tone: Tone }> = {
  UNPAID: { label: 'Unpaid', tone: 'amber' },
  PAID: { label: 'Paid', tone: 'green' },
};

/** Original POD from the transporter. */
export const POD_STATUS: Record<PodStatus, { label: string; tone: Tone }> = {
  NOT_RECEIVED: { label: 'POD Pending', tone: 'amber' },
  RECEIVED: { label: 'POD Received', tone: 'green' },
};

/** POD copy from the dealer / consignee. */
export const DEALER_POD_STATUS: Record<PodStatus, { label: string; tone: Tone }> = {
  NOT_RECEIVED: { label: 'Dealer POD Pending', tone: 'amber' },
  RECEIVED: { label: 'Dealer POD Received', tone: 'green' },
};

export const DOCUMENT_TYPES: Record<DocumentType, string> = {
  POD: 'POD (Proof of Delivery)',
  MAIL_COPY: 'Mail Copy',
  LOADING_SLIP: 'Loading / Unloading Slip',
  OTHER: 'Other Document',
};
