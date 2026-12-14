import { Module } from '@nestjs/common';
import { InvoicePdfService } from './invoice-pdf.service';
import { InvoiceWorkflowService } from './invoice-workflow.service';
import { InvoicesController } from './invoices.controller';
import { InvoicesService } from './invoices.service';

@Module({
  controllers: [InvoicesController],
  providers: [InvoicesService, InvoiceWorkflowService, InvoicePdfService],
  exports: [InvoicesService],
})
export class InvoicesModule {}
