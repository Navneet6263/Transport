'use client';

import { useQuery } from '@tanstack/react-query';
import { useParams } from 'next/navigation';
import { PageHeader } from '@/components/ui/page-header';
import { PageLoader } from '@/components/ui/spinner';
import { InvoiceBuilder } from '@/features/invoices/invoice-builder';
import { api } from '@/lib/api';
import type { InvoiceDetail } from '@/lib/types';

export default function EditInvoicePage() {
  const { id } = useParams<{ id: string }>();
  const { data } = useQuery({ queryKey: ['invoice', id], queryFn: () => api<InvoiceDetail>(`/invoices/${id}`) });

  if (!data) return <PageLoader />;
  return (
    <>
      <PageHeader title={`Edit ${data.invoiceNo}`} back={{ href: `/invoices/${id}`, label: 'Back to invoice' }} />
      <InvoiceBuilder invoice={data} />
    </>
  );
}
