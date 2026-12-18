'use client';

import { useQuery } from '@tanstack/react-query';
import { useParams } from 'next/navigation';
import { PageHeader } from '@/components/ui/page-header';
import { PageLoader } from '@/components/ui/spinner';
import { ConsignmentForm } from '@/features/consignments/consignment-form';
import { consignmentToForm } from '@/features/consignments/schema';
import { api } from '@/lib/api';
import type { Consignment } from '@/lib/types';

export default function EditConsignmentPage() {
  const { id } = useParams<{ id: string }>();
  const { data } = useQuery({ queryKey: ['consignment', id], queryFn: () => api<Consignment>(`/consignments/${id}`) });

  if (!data) return <PageLoader />;
  return (
    <>
      <PageHeader title={`Edit LR ${data.lrNo}`} back={{ href: `/consignments/${id}`, label: 'Back to consignment' }} />
      <ConsignmentForm id={id} initial={consignmentToForm(data)} gstRate={data.gstRate} />
    </>
  );
}
