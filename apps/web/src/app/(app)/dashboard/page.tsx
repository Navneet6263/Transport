'use client';

import { useQuery } from '@tanstack/react-query';
import { AlertCircle, CalendarDays, FileClock, Plus, Truck, Wallet, TrendingUp, FileWarning } from 'lucide-react';
import { LinkButton } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { Skeleton } from '@/components/ui/spinner';
import { StatCard } from '@/components/ui/stat-card';
import { AttentionCards } from '@/features/dashboard/attention-cards';
import { BillingChart } from '@/features/dashboard/billing-chart';
import { RecentTrips } from '@/features/dashboard/recent-trips';
import { TopDues } from '@/features/dashboard/top-dues';
import { api } from '@/lib/api';
import { inrCompact } from '@/lib/format';
import type { DashboardData } from '@/lib/types';
import { useMe } from '@/lib/use-me';

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good Morning' : h < 17 ? 'Good Afternoon' : 'Good Evening';
}

export default function DashboardPage() {
  const { me } = useMe();
  const { data, isLoading } = useQuery({ queryKey: ['dashboard'], queryFn: () => api<DashboardData>('/dashboard') });
  const k = data?.kpis;

  return (
    <>
      <PageHeader
        title={`${greeting()}${me ? `, ${me.name.split(' ')[0]}` : ''}`}
        description={new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
        actions={
          <LinkButton href="/consignments/new" icon={<Plus className="size-4" />}>
            Add Consignment
          </LinkButton>
        }
      />

      {isLoading || !k ? (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-28 rounded-[var(--radius-card)]" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          <StatCard label="Consignments Today" value={k.tripsToday} sub={`${k.tripsThisMonth} this month`} icon={<CalendarDays className="size-4" />} href="/consignments" />
          <StatCard label="Billing This Month" value={inrCompact(k.billingThisMonth)} sub="Taxable value" icon={<TrendingUp className="size-4" />} href="/reports/trips" />
          <StatCard
            label="Customer Outstanding"
            value={inrCompact(k.outstanding)}
            tone={k.outstanding ? 'bad' : 'good'}
            icon={<Wallet className="size-4" />}
            href="/reports/customer-outstanding"
          />
          <StatCard
            label="Due To Transporters"
            value={inrCompact(k.transporterDue)}
            tone={k.transporterDue ? 'warn' : 'good'}
            icon={<Truck className="size-4" />}
            href="/transporter-details"
          />
          <StatCard
            label="Awaiting Approval"
            value={k.pendingApproval}
            sub="Invoices to sign"
            tone={k.pendingApproval ? 'warn' : 'default'}
            icon={<FileClock className="size-4" />}
            href="/invoices?status=PENDING_APPROVAL"
          />
          <StatCard label="POD Pending" value={k.podPending} tone={k.podPending ? 'warn' : 'good'} icon={<FileWarning className="size-4" />} href="/reports/pod-pending" />
          <StatCard
            label="Not Invoiced Yet"
            value={k.notInvoiced}
            tone={k.notInvoiced ? 'warn' : 'good'}
            icon={<AlertCircle className="size-4" />}
            href="/consignments?invoiced=no"
          />
          {k.marginThisMonth !== null ? (
            <StatCard
              label="Margin This Month"
              value={inrCompact(k.marginThisMonth)}
              tone={k.marginThisMonth >= 0 ? 'good' : 'bad'}
              sub="Admin only · billing − transporter"
              icon={<TrendingUp className="size-4" />}
              href="/reports/profit"
            />
          ) : (
            <StatCard label="Consignments This Month" value={k.tripsThisMonth} icon={<CalendarDays className="size-4" />} />
          )}
        </div>
      )}

      <div className="mt-6">
        <AttentionCards alerts={data?.alerts} />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <BillingChart data={data?.chart} />
        </div>
        <TopDues data={data?.topDues} />
      </div>

      <div className="mt-6">
        <RecentTrips rows={data?.recent} loading={isLoading} />
      </div>
    </>
  );
}
