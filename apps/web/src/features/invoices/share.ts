import { toast } from 'sonner';
import { fileUrl } from '@/lib/api';
import { fmtDate, inr } from '@/lib/format';
import type { InvoiceDetail } from '@/lib/types';

function message(inv: InvoiceDetail, company: string) {
  return [
    `Dear ${inv.customer.contactPerson || inv.customer.name},`,
    '',
    `Please find invoice ${inv.invoiceNo} dated ${fmtDate(inv.invoiceDate)} for ${inr(inv.totalAmount)}.`,
    `LRs: ${inv.items.map((i) => i.consignment.lrNo).join(', ')}`,
    '',
    `Regards,`,
    company,
  ].join('\n');
}

/**
 * Share on WhatsApp.
 * Phones: the native share sheet sends the actual PDF file (pick WhatsApp).
 * Desktop: downloads the PDF and opens WhatsApp Web with the message – attach the file there.
 */
export async function shareInvoice(inv: InvoiceDetail, company: string) {
  const text = message(inv, company);
  const name = `${inv.invoiceNo.replace(/\//g, '-')}.pdf`;

  try {
    const res = await fetch(fileUrl(`/invoices/${inv.id}/pdf`));
    if (!res.ok) throw new Error('Could not create PDF');
    const file = new File([await res.blob()], name, { type: 'application/pdf' });

    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], text, title: `Invoice ${inv.invoiceNo}` });
      return;
    }

    const url = URL.createObjectURL(file);
    const a = Object.assign(document.createElement('a'), { href: url, download: name });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);

    const phone = inv.customer.phone ? `91${inv.customer.phone}` : '';
    window.open(`https://wa.me/${phone}?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
    toast.info('PDF downloaded – attach it in the WhatsApp chat.');
  } catch (e) {
    if ((e as Error).name !== 'AbortError') toast.error((e as Error).message || 'Could not share');
  }
}
