import { Body, Controller, Get, Param, Post, Put, Query, StreamableFile } from '@nestjs/common';
import { Role } from '@prisma/client';
import { AuthUser, CurrentUser, Roles } from '../common/decorators/auth.decorators';
import { InvoicePdfService } from './invoice-pdf.service';
import { InvoiceWorkflowService } from './invoice-workflow.service';
import { InvoiceDto, InvoiceListQueryDto, RejectInvoiceDto } from './invoices.dto';
import { InvoicesService } from './invoices.service';

@Controller('invoices')
export class InvoicesController {
  constructor(
    private readonly invoices: InvoicesService,
    private readonly workflow: InvoiceWorkflowService,
    private readonly pdf: InvoicePdfService,
  ) {}

  @Get()
  list(@Query() query: InvoiceListQueryDto) {
    return this.invoices.list(query);
  }

  @Get('uninvoiced/:customerId')
  uninvoiced(@Param('customerId') customerId: string) {
    return this.invoices.uninvoiced(customerId);
  }

  @Get(':id')
  get(@Param('id') id: string) {
    return this.invoices.get(id);
  }

  @Get(':id/pdf')
  async downloadPdf(@Param('id') id: string, @Query('download') download?: string, @Query('attachments') attachments?: string) {
    const { buffer, fileName } = attachments ? await this.pdf.renderWithAttachments(id) : await this.pdf.render(id);
    return new StreamableFile(buffer, {
      type: 'application/pdf',
      disposition: `${download ? 'attachment' : 'inline'}; filename="${fileName}"`,
    });
  }

  @Post()
  create(@Body() dto: InvoiceDto, @CurrentUser() user: AuthUser) {
    return this.invoices.create(dto, user.id);
  }

  @Put(':id')
  update(@Param('id') id: string, @Body() dto: InvoiceDto) {
    return this.invoices.update(id, dto);
  }

  @Post(':id/submit')
  submit(@Param('id') id: string) {
    return this.workflow.submit(id);
  }

  @Roles(Role.ADMIN)
  @Post(':id/approve')
  approve(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.workflow.approve(id, user);
  }

  @Roles(Role.ADMIN)
  @Post(':id/reject')
  reject(@Param('id') id: string, @Body() dto: RejectInvoiceDto) {
    return this.workflow.reject(id, dto.note);
  }

  @Roles(Role.ADMIN)
  @Post(':id/reopen')
  reopen(@Param('id') id: string) {
    return this.workflow.reopen(id);
  }

  @Roles(Role.ADMIN)
  @Post(':id/cancel')
  cancel(@Param('id') id: string) {
    return this.workflow.cancel(id);
  }
}
