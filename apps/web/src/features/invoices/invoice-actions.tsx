'use client';

import { Ban, CheckCircle2, Download, Eye, FileStack, Pencil, RotateCcw, Send, Share2, Wallet, XCircle } from 'lucide-react';
import { useState } from 'react';
import { Button, LinkButton } from '@/components/ui/button';
import { useConfirm } from '@/components/ui/confirm';
import { Dialog } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Textarea } from '@/components/ui/input';
import { PaymentDialog } from '@/features/payments/payment-dialog';
import { api, fileUrl } from '@/lib/api';
import { useAction, useSettings } from '@/lib/queries';
import type { InvoiceDetail } from '@/lib/types';
import { useMe } from '@/lib/use-me';
import { shareInvoice } from './share';

const INVALIDATE = [['invoice'], ['invoices'], ['consignments'], ['consignment'], ['uninvoiced'], ['dashboard']];

export function InvoiceActions({ invoice }: { invoice: InvoiceDetail }) {
  const { isAdmin } = useMe();
  const { data: settings } = useSettings();
  const confirm = useConfirm();
  const [rejectOpen, setRejectOpen] = useState(false);
  const [note, setNote] = useState('');
  const [payOpen, setPayOpen] = useState(false);
  const [sharing, setSharing] = useState(false);
  const id = invoice.id;
  const s = invoice.status;

  const submit = useAction(() => api(`/invoices/${id}/submit`, { method: 'POST' }), { success: 'Sent for approval', invalidate: INVALIDATE });
  const approve = useAction(() => api(`/invoices/${id}/approve`, { method: 'POST' }), { success: 'Invoice approved & signed', invalidate: INVALIDATE });
  const reject = useAction(() => api(`/invoices/${id}/reject`, { method: 'POST', body: { note } }), {
    success: 'Sent back to manager',
    invalidate: INVALIDATE,
    onSuccess: () => setRejectOpen(false),
  });
  const reopen = useAction(() => api(`/invoices/${id}/reopen`, { method: 'POST' }), {
    success: 'Invoice reopened – correct it and approve again',
    invalidate: INVALIDATE,
  });
  const cancel = useAction(() => api(`/invoices/${id}/cancel`, { method: 'POST' }), { success: 'Invoice cancelled', invalidate: INVALIDATE });

  const editable = s === 'DRAFT' || s === 'REJECTED';
  const canPay = s === 'APPROVED' && invoice.collectionStatus !== 'PAID';

  return (
    <div className="flex flex-wrap gap-2">
      <LinkButton href={fileUrl(`/invoices/${id}/pdf`)} external variant="secondary" icon={<Eye className="size-4" />}>
        View PDF
      </LinkButton>
      <LinkButton href={fileUrl(`/invoices/${id}/pdf`, { download: 1 })} download variant="secondary" icon={<Download className="size-4" />}>
        Download
      </LinkButton>
      <LinkButton
        href={fileUrl(`/invoices/${id}/pdf`, { download: 1, attachments: 1 })}
        download
        variant="secondary"
        icon={<FileStack className="size-4" />}
      >
        Invoice + Documents
      </LinkButton>
      {s === 'APPROVED' && (
        <Button
          variant="secondary"
          loading={sharing}
          icon={<Share2 className="size-4" />}
          onClick={async () => {
            setSharing(true);
            await shareInvoice(invoice, settings?.companyName ?? 'SRL Logistics');
            setSharing(false);
          }}
        >
          WhatsApp
        </Button>
      )}
      {editable && (
        <LinkButton href={`/invoices/${id}/edit`} variant="secondary" icon={<Pencil className="size-4" />}>
          Edit
        </LinkButton>
      )}
      {editable && !isAdmin && (
        <Button onClick={() => submit.mutate(undefined)} loading={submit.isPending} icon={<Send className="size-4" />}>
          Send for approval
        </Button>
      )}
      {isAdmin && s === 'PENDING_APPROVAL' && (
        <Button variant="secondary" onClick={() => setRejectOpen(true)} icon={<XCircle className="size-4" />}>
          Reject
        </Button>
      )}
      {isAdmin && (s === 'DRAFT' || s === 'PENDING_APPROVAL' || s === 'REJECTED') && (
        <Button
          variant="success"
          loading={approve.isPending}
          icon={<CheckCircle2 className="size-4" />}
          onClick={async () => {
            const ok = await confirm({
              title: `Approve ${invoice.invoiceNo}?`,
              message: settings?.hasSignature
                ? 'Your digital signature will be added to the invoice and it will be locked for editing.'
                : 'No signature image is uploaded yet (Settings → Branding). The invoice will be approved without a signature image.',
              confirmLabel: 'Approve & sign',
            });
            if (ok) approve.mutate(undefined);
          }}
        >
          Approve & sign
        </Button>
      )}
      {isAdmin && s === 'APPROVED' && (
        <Button
          variant="secondary"
          loading={reopen.isPending}
          icon={<RotateCcw className="size-4" />}
          onClick={async () => {
            const ok = await confirm({
              title: `Correct ${invoice.invoiceNo}?`,
              message:
                'The invoice goes back to Draft with the same number. You can then change its date (same financial year), GST type or LRs and approve it again. Check GST implications with your CA if it was already filed.',
              confirmLabel: 'Reopen for correction',
            });
            if (ok) reopen.mutate(undefined);
          }}
        >
          Correct Invoice
        </Button>
      )}
      {canPay && (
        <Button onClick={() => setPayOpen(true)} icon={<Wallet className="size-4" />}>
          Record payment
        </Button>
      )}
      {isAdmin && s !== 'CANCELLED' && invoice.payments.length === 0 && (
        <Button
          variant="ghost"
          loading={cancel.isPending}
          icon={<Ban className="size-4" />}
          onClick={async () => {
            const ok = await confirm({
              title: `Cancel ${invoice.invoiceNo}?`,
              message: 'The invoice number stays used (GST series). Its LRs become free to put on a new invoice.',
              confirmLabel: 'Cancel invoice',
              tone: 'danger',
            });
            if (ok) cancel.mutate(undefined);
          }}
        >
          Cancel invoice
        </Button>
      )}

      <Dialog
        open={rejectOpen}
        onClose={() => setRejectOpen(false)}
        title="Send back for correction"
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setRejectOpen(false)}>
              Cancel
            </Button>
            <Button variant="danger" disabled={note.trim().length < 3} loading={reject.isPending} onClick={() => reject.mutate(undefined)}>
              Reject
            </Button>
          </>
        }
      >
        <Field label="What should be corrected?" required>
          <Textarea autoFocus value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Detention charges on LR 1023 are wrong" />
        </Field>
      </Dialog>

      <PaymentDialog open={payOpen} onClose={() => setPayOpen(false)} invoice={invoice} />
    </div>
  );
}
