'use client';

import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { PageHeader } from '@/components/ui/page-header';
import { InvoiceBuilder } from '@/features/invoices/invoice-builder';

function NewInvoice() {
  const params = useSearchParams();
  const lr = params.get('lr');
  return <InvoiceBuilder initialCustomerId={params.get('customerId') ?? ''} initialLrIds={lr ? [lr] : []} />;
}

export default function NewInvoicePage() {
  return (
    <>
      <PageHeader
        title="Generate invoice"
        description="Pick the Bill to Party, add LRs and upload their documents."
        back={{ href: '/invoices', label: 'Invoices' }}
      />
      <Suspense>
        <NewInvoice />
      </Suspense>
    </>
  );
}
