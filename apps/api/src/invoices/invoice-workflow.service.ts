import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InvoiceStatus, Role } from '@prisma/client';
import { AuthUser } from '../common/decorators/auth.decorators';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Invoice approval flow – the "cross check" the owner asked for:
 *
 *   DRAFT ──submit──▶ PENDING_APPROVAL ──approve (admin)──▶ APPROVED  (signature is applied)
 *     ▲                     │
 *     └──── edit ◀── REJECTED ◀──reject (admin, with note)
 *
 * An admin may approve a draft or a corrected rejected invoice directly. Any non-cancelled invoice without payments
 * can be cancelled by an admin; its LRs become free to invoice again.
 */
@Injectable()
export class InvoiceWorkflowService {
  constructor(private readonly prisma: PrismaService) {}

  async submit(id: string) {
    const invoice = await this.find(id);
    if (invoice.status !== InvoiceStatus.DRAFT && invoice.status !== InvoiceStatus.REJECTED) {
      throw new ConflictException('Only draft or rejected invoices can be sent for approval');
    }
    await this.assertHasLrs(id);
    return this.prisma.invoice.update({
      where: { id },
      data: { status: InvoiceStatus.PENDING_APPROVAL, rejectionNote: '' },
      select: { id: true, status: true },
    });
  }

  async approve(id: string, admin: AuthUser) {
    if (admin.role !== Role.ADMIN) throw new BadRequestException('Only an admin can approve invoices');
    const invoice = await this.find(id);
    // Admin may approve a corrected rejected invoice without the manager re-submitting it.
    const approvable: InvoiceStatus[] = [InvoiceStatus.DRAFT, InvoiceStatus.PENDING_APPROVAL, InvoiceStatus.REJECTED];
    if (!approvable.includes(invoice.status)) {
      throw new ConflictException('This invoice cannot be approved in its current state');
    }
    await this.assertHasLrs(id);
    return this.prisma.invoice.update({
      where: { id },
      data: {
        status: InvoiceStatus.APPROVED,
        approvedById: admin.id,
        approvedAt: new Date(),
        rejectionNote: '',
      },
      select: { id: true, status: true, approvedAt: true },
    });
  }

  async reject(id: string, note: string) {
    const invoice = await this.find(id);
    if (invoice.status !== InvoiceStatus.PENDING_APPROVAL) {
      throw new ConflictException('Only invoices awaiting approval can be rejected');
    }
    return this.prisma.invoice.update({
      where: { id },
      data: { status: InvoiceStatus.REJECTED, rejectionNote: note.trim() },
      select: { id: true, status: true },
    });
  }

  /**
   * Admin correction: an approved invoice goes back to draft with the same number, so its date,
   * GST type or LRs can be fixed and it can be approved (signed) again.
   */
  async reopen(id: string) {
    const invoice = await this.find(id);
    if (invoice.status !== InvoiceStatus.APPROVED) throw new ConflictException('Only approved invoices can be reopened for correction');
    return this.prisma.invoice.update({
      where: { id },
      data: { status: InvoiceStatus.DRAFT, approvedById: null, approvedAt: null },
      select: { id: true, status: true },
    });
  }

  async cancel(id: string) {
    const invoice = await this.find(id);
    if (invoice.status === InvoiceStatus.CANCELLED) throw new ConflictException('Invoice is already cancelled');
    const payments = await this.prisma.customerPayment.count({ where: { invoiceId: id } });
    if (payments > 0) throw new ConflictException('Delete the payments recorded on this invoice before cancelling it');

    // Invoice number is kept (GST needs an unbroken series); LRs are released for re-invoicing.
    await this.prisma.$transaction([
      this.prisma.consignment.updateMany({ where: { invoiceId: id }, data: { invoiceId: null } }),
      this.prisma.invoice.update({ where: { id }, data: { status: InvoiceStatus.CANCELLED } }),
    ]);
    return { id, status: InvoiceStatus.CANCELLED };
  }

  private async find(id: string) {
    const invoice = await this.prisma.invoice.findUnique({ where: { id }, select: { id: true, status: true } });
    if (!invoice) throw new NotFoundException('Invoice not found');
    return invoice;
  }

  private async assertHasLrs(id: string) {
    const count = await this.prisma.consignment.count({ where: { invoiceId: id } });
    if (count === 0) throw new BadRequestException('Add at least one LR to the invoice');
  }
}
