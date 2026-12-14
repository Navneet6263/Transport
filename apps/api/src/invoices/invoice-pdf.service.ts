import { Injectable } from '@nestjs/common';
import PDFDocument from 'pdfkit';
import { SettingsService } from '../settings/settings.service';
import { InvoicesService } from './invoices.service';
import { InvoicePdfBuilder } from './pdf/invoice-pdf.builder';
import { PAGE, toBuffer, watermark } from './pdf/pdf-helpers';

@Injectable()
export class InvoicePdfService {
  constructor(
    private readonly invoices: InvoicesService,
    private readonly settings: SettingsService,
  ) {}

  async render(id: string): Promise<{ buffer: Buffer; fileName: string }> {
    const [invoice, settings, logo, signature] = await Promise.all([
      this.invoices.get(id),
      this.settings.get(),
      this.settings.optionalAssetPath('logo'),
      this.settings.optionalAssetPath('signature'),
    ]);

    const doc = new PDFDocument({
      size: [PAGE.width, PAGE.height],
      margin: PAGE.margin,
      bufferPages: true,
      info: { Title: `Invoice ${invoice.invoiceNo}`, Author: settings.companyName },
    });

    new InvoicePdfBuilder(doc, invoice, settings, { logo, signature }).build();

    // Anything not approved gets a watermark so it can't be mistaken for a final invoice.
    const mark = invoice.status === 'CANCELLED' ? 'CANCELLED' : invoice.status === 'APPROVED' ? null : 'DRAFT';
    if (mark) {
      const range = doc.bufferedPageRange();
      for (let i = range.start; i < range.start + range.count; i++) {
        doc.switchToPage(i);
        watermark(doc, mark);
      }
    }

    const buffer = await toBuffer(doc);
    return { buffer, fileName: `${invoice.invoiceNo.replace(/\//g, '-')}.pdf` };
  }
}
