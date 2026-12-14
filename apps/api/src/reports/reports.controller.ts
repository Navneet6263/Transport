import { Controller, Get, Param, Query, StreamableFile } from '@nestjs/common';
import { AuthUser, CurrentUser } from '../common/decorators/auth.decorators';
import { ReportQueryDto } from './report.types';
import { ReportsService } from './reports.service';

const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

@Controller('reports')
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Get()
  catalogue(@CurrentUser() user: AuthUser) {
    return this.reports.catalogue(user);
  }

  /** GET /reports/:key → JSON;  GET /reports/:key?format=xlsx → Excel download. */
  @Get(':key')
  async run(@Param('key') key: string, @Query() query: ReportQueryDto, @CurrentUser() user: AuthUser) {
    if (query.format === 'xlsx') {
      const { buffer, fileName } = await this.reports.excel(key, query, user);
      return new StreamableFile(buffer, { type: XLSX, disposition: `attachment; filename="${fileName}"` });
    }
    return this.reports.run(key, query, user);
  }
}
