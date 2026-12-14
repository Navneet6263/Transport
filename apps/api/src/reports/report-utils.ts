import { Prisma } from '@prisma/client';
import { formatDateIN, parseDateOnly, startOfTodayUtc } from '../common/utils/dates';
import { round2 } from '../common/utils/money';
import { ReportQueryDto } from './report.types';

/** ISO "YYYY-MM-DD" for date cells (the UI and Excel format it). */
export function iso(date: Date | null | undefined): string | null {
  return date ? date.toISOString().slice(0, 10) : null;
}

export function dateRange(q: ReportQueryDto): Prisma.DateTimeFilter | undefined {
  if (!q.from && !q.to) return undefined;
  return {
    ...(q.from ? { gte: parseDateOnly(q.from) } : {}),
    ...(q.to ? { lte: parseDateOnly(q.to) } : {}),
  };
}

export function periodLabel(q: ReportQueryDto): string {
  if (q.from && q.to) return `${formatDateIN(parseDateOnly(q.from))} to ${formatDateIN(parseDateOnly(q.to))}`;
  if (q.from) return `From ${formatDateIN(parseDateOnly(q.from))}`;
  if (q.to) return `Up to ${formatDateIN(parseDateOnly(q.to))}`;
  return 'All dates';
}

export function daysSince(date: Date): number {
  return Math.max(0, Math.floor((startOfTodayUtc().getTime() - date.getTime()) / 86_400_000));
}

export function ageBucket(days: number): '0-30' | '31-60' | '61-90' | '90+' {
  if (days <= 30) return '0-30';
  if (days <= 60) return '31-60';
  if (days <= 90) return '61-90';
  return '90+';
}

export function total<T>(rows: T[], pick: (r: T) => number): number {
  return round2(rows.reduce((acc, r) => acc + pick(r), 0));
}

export const statusLabel = (s: string) =>
  ({ PAID: 'Paid', UNPAID: 'Unpaid', RECEIVED: 'Received', NOT_RECEIVED: 'Not Received', PARTIAL: 'Partial' })[s] ?? s;
