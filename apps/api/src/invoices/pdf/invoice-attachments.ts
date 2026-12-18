import { Logger } from '@nestjs/common';
import { DocumentType } from '@prisma/client';
import { existsSync, readFileSync } from 'fs';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { storedFilePath } from '../../common/upload/upload.util';
import { DOCUMENTS_FOLDER } from '../../documents/documents.service';

export interface AttachmentFile {
  lrNo: string;
  type: DocumentType;
  storedName: string;
  mimeType: string;
  originalName: string;
}

/** Order inside each LR – same as the client's sample bundles: LR copy / POD first, then the mail approval. */
const TYPE_ORDER: DocumentType[] = [DocumentType.POD, DocumentType.MAIL_COPY, DocumentType.LOADING_SLIP, DocumentType.OTHER];
const A4 = { w: 595.28, h: 841.89 };
const log = new Logger('InvoiceAttachments');

export function sortAttachments<T extends { type: DocumentType }>(docs: T[]): T[] {
  return [...docs].sort((a, b) => TYPE_ORDER.indexOf(a.type) - TYPE_ORDER.indexOf(b.type));
}

/**
 * Invoice PDF followed by every LR's uploaded documents (PDF pages are copied, JPG/PNG photos are
 * placed one per page, fitted and centred). Files that can't be read get a short note page instead
 * of failing the whole download.
 */
export async function appendAttachments(invoicePdf: Buffer, files: AttachmentFile[]): Promise<Buffer> {
  const out = await PDFDocument.load(invoicePdf);
  const font = await out.embedFont(StandardFonts.Helvetica);

  const note = (text: string) => {
    const page = out.addPage([A4.w, A4.h]);
    page.drawText(text, { x: 48, y: A4.h - 72, size: 11, font });
  };

  for (const f of files) {
    const path = storedFilePath(DOCUMENTS_FOLDER, f.storedName);
    try {
      if (!existsSync(path)) throw new Error('file missing');
      const bytes = readFileSync(path);
      if (f.mimeType === 'application/pdf') {
        const src = await PDFDocument.load(bytes, { ignoreEncryption: true });
        const pages = await out.copyPages(src, src.getPageIndices());
        pages.forEach((p) => out.addPage(p));
      } else if (f.mimeType === 'image/jpeg' || f.mimeType === 'image/png') {
        const img = f.mimeType === 'image/png' ? await out.embedPng(bytes) : await out.embedJpg(bytes);
        // Landscape photos (most LR copies) get a landscape page.
        const landscape = img.width > img.height;
        const [pw, ph] = landscape ? [A4.h, A4.w] : [A4.w, A4.h];
        const margin = 24;
        const scale = Math.min((pw - margin * 2) / img.width, (ph - margin * 2) / img.height);
        const w = img.width * scale;
        const h = img.height * scale;
        out.addPage([pw, ph]).drawImage(img, { x: (pw - w) / 2, y: (ph - h) / 2, width: w, height: h });
      } else {
        note(`LR ${f.lrNo}: "${f.originalName}" (${f.mimeType}) cannot be added to a PDF – open it from the LR page.`);
      }
    } catch (e) {
      log.warn(`Could not attach ${f.storedName}: ${(e as Error).message}`);
      note(`LR ${f.lrNo}: "${f.originalName}" could not be attached.`);
    }
  }
  return Buffer.from(await out.save());
}
