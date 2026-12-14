'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { PageHeader } from '@/components/ui/page-header';
import { PageLoader } from '@/components/ui/spinner';
import { Tabs } from '@/components/ui/tabs';
import { AccountCard } from '@/features/settings/account-card';
import { BrandingCard } from '@/features/settings/branding-card';
import { CompanyForm } from '@/features/settings/company-form';
import { InvoiceSettings } from '@/features/settings/invoice-settings';
import { LookupsCard } from '@/features/settings/lookups-card';
import { UsersCard } from '@/features/settings/users-card';
import { useSettings } from '@/lib/queries';
import { useMe } from '@/lib/use-me';

type Tab = 'company' | 'invoice' | 'branding' | 'lists' | 'users' | 'account';

const ADMIN_TABS: Array<{ value: Tab; label: string }> = [
  { value: 'company', label: 'Company' },
  { value: 'invoice', label: 'Invoice & GST' },
  { value: 'branding', label: 'Logo & signature' },
  { value: 'lists', label: 'Dropdowns' },
  { value: 'users', label: 'Users' },
  { value: 'account', label: 'My account' },
];

function SettingsContent() {
  const router = useRouter();
  const params = useSearchParams();
  const { me, isAdmin } = useMe();
  const { data: settings } = useSettings();

  if (!me) return <PageLoader />;
  // Managers only manage their own account.
  const tabs = isAdmin ? ADMIN_TABS : ADMIN_TABS.filter((t) => t.value === 'account');
  const requested = params.get('tab') as Tab | null;
  const tab: Tab = tabs.some((t) => t.value === requested) ? requested! : tabs[0].value;

  return (
    <>
      <PageHeader title="Settings" description={isAdmin ? 'Company, invoice, signature and users.' : 'Your account.'} />
      {tabs.length > 1 && (
        <Tabs className="mb-6" value={tab} onChange={(v) => router.replace(`/settings?tab=${v}`, { scroll: false })} items={tabs} />
      )}
      {tab === 'account' ? (
        <AccountCard />
      ) : !settings ? (
        <PageLoader />
      ) : tab === 'company' ? (
        <CompanyForm settings={settings} />
      ) : tab === 'invoice' ? (
        <InvoiceSettings settings={settings} />
      ) : tab === 'branding' ? (
        <BrandingCard settings={settings} />
      ) : tab === 'lists' ? (
        <LookupsCard />
      ) : (
        <UsersCard />
      )}
    </>
  );
}

export default function SettingsPage() {
  return (
    <Suspense>
      <SettingsContent />
    </Suspense>
  );
}
