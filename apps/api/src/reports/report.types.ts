import { PaymentStatus, PodStatus, Role } from '@prisma/client';
import { IsDateString, IsEnum, IsIn, IsOptional, IsString } from 'class-validator';
import { PrismaService } from '../prisma/prisma.service';

export type ColumnType = 'text' | 'money' | 'date' | 'number' | 'percent';

export interface ReportColumn {
  key: string;
  header: string;
  type: ColumnType;
  /** Excel column width in characters. */
  width?: number;
  /** Add this column to the totals row. */
  total?: boolean;
}

export type ReportRow = Record<string, string | number | null>;

export interface ReportSummaryItem {
  label: string;
  value: number;
  type: ColumnType;
  tone?: 'default' | 'good' | 'warn' | 'bad';
}

export interface ReportResult {
  key: ReportKey;
  title: string;
  subtitle: string;
  columns: ReportColumn[];
  rows: ReportRow[];
  summary: ReportSummaryItem[];
}

export const REPORT_KEYS = [
  'trips',
  'transporter-payments',
  'transporter-summary',
  'pod-pending',
  'outstanding',
  'customer-outstanding',
  'outstanding-daily',
  'collections',
  'gst-register',
  'profit',
] as const;
export type ReportKey = (typeof REPORT_KEYS)[number];

export class ReportQueryDto {
  @IsOptional() @IsDateString({ strict: true }) from?: string;
  @IsOptional() @IsDateString({ strict: true }) to?: string;
  @IsOptional() @IsString() customerId?: string;
  @IsOptional() @IsString() transporterId?: string;
  @IsOptional() @IsEnum(PaymentStatus) advanceStatus?: PaymentStatus;
  @IsOptional() @IsEnum(PaymentStatus) balanceStatus?: PaymentStatus;
  @IsOptional() @IsEnum(PodStatus) podStatus?: PodStatus;
  @IsOptional() @IsIn(['json', 'xlsx']) format?: 'json' | 'xlsx';
}

export interface ReportContext {
  prisma: PrismaService;
  query: ReportQueryDto;
}

export interface ReportDefinition {
  key: ReportKey;
  title: string;
  description: string;
  /** Filters the UI should show for this report. */
  filters: Array<'date' | 'customer' | 'transporter' | 'advanceStatus' | 'balanceStatus' | 'podStatus'>;
  roles?: Role[];
  /** Left out of the Reports menu (the link still works). */
  hidden?: boolean;
  run(ctx: ReportContext): Promise<Omit<ReportResult, 'key' | 'title'>>;
}
