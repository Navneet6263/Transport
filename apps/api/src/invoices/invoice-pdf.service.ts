import { Injectable } from '@nestjs/common';
import { existsSync } from 'fs';
import { join } from 'path';
import PDFDocument from 'pdfkit';
import { PrismaService } from '../prisma/prisma.service';
import { SettingsService } from '../settings/settings.service';
import { InvoicesService } from './invoices.service';
import { InvoicePdfBuilder } from './pdf/invoice-pdf.builder';
import { appendAttachments, sortAttachments } from './pdf/invoice-attachments';
import { PAGE, toBuffer, watermark } from './pdf/pdf-helpers';

const BUILT_IN_LOGO = join(__dirname, '..', 'assets', 'srl-logo.png');

@Injectable()
export class InvoicePdfService {
  constructor(
    private readonly invoices: InvoicesService,
    private readonly settings: SettingsService,
    private readonly prisma: PrismaService,
  ) {}

  /** Invoice followed by each LR's POD / LR copy, mail approval and other uploads – the bundle sent to the customer. */
  async renderWithAttachments(id: string): Promise<{ buffer: Buffer; fileName: string }> {
    const { buffer, fileName } = await this.render(id);
    const items = await this.prisma.invoiceItem.findMany({
      where: { invoiceId: id },
      orderBy: { consignment: { consignmentDate: 'asc' } },
      select: {
        consignment: {
          select: {
            lrNo: true,
            documents: { orderBy: { createdAt: 'asc' }, select: { type: true, storedName: true, mimeType: true, originalName: true } },
          },
        },
      },
    });
    const files = items.flatMap(({ consignment: c }) => sortAttachments(c.documents).map((d) => ({ ...d, lrNo: c.lrNo })));
    return { buffer: await appendAttachments(buffer, files), fileName: fileName.replace(/\.pdf$/, '-with-documents.pdf') };
  }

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

    // No uploaded logo → the original SRL Logistics artwork bundled with the API (src/assets → dist/assets).
    const fallback = existsSync(BUILT_IN_LOGO) ? BUILT_IN_LOGO : null;
    new InvoicePdfBuilder(doc, invoice, settings, { logo: logo ?? fallback, signature, logoHasTagline: !logo && !!fallback }).build();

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
    return { buffer, fileName: `Invoice-${invoice.invoiceNo.replace(/\//g, '-')}.pdf` };
  }
}
