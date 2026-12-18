import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { AuthUser } from '../common/decorators/auth.decorators';
import { PrismaService } from '../prisma/prisma.service';
import { SettingsService } from '../settings/settings.service';
import { collections, customerOutstanding, gstRegister, outstanding, outstandingDaily } from './definitions/customer-reports';
import { transporterPayments, transporterSummary } from './definitions/transporter-reports';
import { podPending, profitReport, tripRegister } from './definitions/trip-reports';
import { reportToExcel } from './report-excel';
import { ReportDefinition, ReportQueryDto, ReportResult } from './report.types';

const DEFINITIONS: ReportDefinition[] = [
  tripRegister,
  transporterPayments,
  transporterSummary,
  podPending,
  outstanding,
  customerOutstanding,
  outstandingDaily,
  collections,
  gstRegister,
  profitReport,
];

@Injectable()
export class ReportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settings: SettingsService,
  ) {}

  /** Reports this user may run, for the Reports menu. */
  catalogue(user: AuthUser) {
    return DEFINITIONS.filter((d) => !d.hidden && this.allowed(d, user)).map(({ key, title, description, filters }) => ({
      key,
      title,
      description,
      filters,
    }));
  }

  async run(key: string, query: ReportQueryDto, user: AuthUser): Promise<ReportResult> {
    const def = DEFINITIONS.find((d) => d.key === key);
    if (!def) throw new NotFoundException('Report not found');
    if (!this.allowed(def, user)) throw new ForbiddenException('You do not have access to this report');
    const result = await def.run({ prisma: this.prisma, query });
    return { key: def.key, title: def.title, ...result };
  }

  async excel(key: string, query: ReportQueryDto, user: AuthUser) {
    const report = await this.run(key, query, user);
    const { companyName } = await this.settings.get();
    const buffer = await reportToExcel(report, companyName);
    const stamp = new Date().toISOString().slice(0, 10);
    return { buffer, fileName: `${report.key}-${stamp}.xlsx` };
  }

  private allowed(def: ReportDefinition, user: AuthUser) {
    return !def.roles || def.roles.includes(user.role);
  }
}
