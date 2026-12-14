import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { DocumentType, PodStatus } from '@prisma/client';
import { existsSync, unlinkSync } from 'fs';
import { storedFilePath } from '../common/upload/upload.util';
import { LOCKED_INVOICE_STATUSES } from '../consignments/consignment-filters';
import { PrismaService } from '../prisma/prisma.service';

export const DOCUMENTS_FOLDER = 'documents';

const DOC_SELECT = { id: true, type: true, originalName: true, mimeType: true, size: true, createdAt: true } as const;

@Injectable()
export class DocumentsService {
  constructor(private readonly prisma: PrismaService) {}

  listForConsignment(consignmentId: string) {
    return this.prisma.document.findMany({
      where: { consignmentId },
      orderBy: { createdAt: 'asc' },
      select: DOC_SELECT,
    });
  }

  /** Saves the upload record. Uploading a POD automatically marks the LR's POD as received. */
  async add(consignmentId: string, type: DocumentType, file: Express.Multer.File, userId: string) {
    const exists = await this.prisma.consignment.findUnique({ where: { id: consignmentId }, select: { id: true } });
    if (!exists) {
      removeFile(file.filename);
      throw new NotFoundException('LR not found');
    }

    return this.prisma.$transaction(async (tx) => {
      const doc = await tx.document.create({
        data: {
          consignmentId,
          type,
          originalName: file.originalname.slice(0, 200),
          storedName: file.filename,
          mimeType: file.mimetype,
          size: file.size,
          uploadedById: userId,
        },
        select: DOC_SELECT,
      });
      if (type === DocumentType.POD) {
        await tx.consignment.update({ where: { id: consignmentId }, data: { podStatus: PodStatus.RECEIVED } });
      }
      return doc;
    });
  }

  async fileFor(id: string) {
    const doc = await this.prisma.document.findUnique({ where: { id } });
    if (!doc) throw new NotFoundException('Document not found');
    const path = storedFilePath(DOCUMENTS_FOLDER, doc.storedName);
    if (!existsSync(path)) throw new NotFoundException('File is missing on the server');
    return { path, doc };
  }

  async remove(id: string) {
    const doc = await this.prisma.document.findUnique({
      where: { id },
      include: { consignment: { select: { id: true, invoice: { select: { status: true } } } } },
    });
    if (!doc) throw new NotFoundException('Document not found');
    const invoiceStatus = doc.consignment.invoice?.status;
    if (invoiceStatus && LOCKED_INVOICE_STATUSES.includes(invoiceStatus)) {
      throw new ConflictException('Documents of an approved or pending invoice cannot be removed');
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.document.delete({ where: { id } });
      if (doc.type === DocumentType.POD) {
        const podsLeft = await tx.document.count({
          where: { consignmentId: doc.consignmentId, type: DocumentType.POD },
        });
        if (podsLeft === 0) {
          await tx.consignment.update({
            where: { id: doc.consignmentId },
            data: { podStatus: PodStatus.NOT_RECEIVED },
          });
        }
      }
    });
    removeFile(doc.storedName);
  }

  async deleteAllForConsignment(consignmentId: string) {
    const docs = await this.prisma.document.findMany({ where: { consignmentId }, select: { storedName: true } });
    await this.prisma.document.deleteMany({ where: { consignmentId } });
    docs.forEach((d) => removeFile(d.storedName));
  }
}

function removeFile(storedName: string) {
  try {
    unlinkSync(storedFilePath(DOCUMENTS_FOLDER, storedName));
  } catch {
    // Already removed – ignore.
  }
}
