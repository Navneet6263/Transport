'use client';

import { PageHeader } from '@/components/ui/page-header';
import { ConsignmentForm } from '@/features/consignments/consignment-form';
import { emptyConsignment } from '@/features/consignments/schema';

export default function NewConsignmentPage() {
  return (
    <>
      <PageHeader
        title="Add Consignment"
        description="Enter the vehicle loaded today. Fields marked * are required."
        back={{ href: '/consignments', label: 'Daily Vehicle Loaded' }}
      />
      <ConsignmentForm initial={emptyConsignment()} />
    </>
  );
}
