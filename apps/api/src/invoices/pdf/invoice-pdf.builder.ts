import { Setting } from '@prisma/client';
import { amountInWords } from '../../common/utils/amount-in-words';
import { formatDateIN } from '../../common/utils/dates';
import { round2, toNum } from '../../common/utils/money';
import { InvoiceDetail } from '../invoice-queries';
import { box, COLORS, CONTENT_WIDTH, Doc, field, FONT, hline, inr, isInterState, LEFT, PAGE, RIGHT } from './pdf-helpers';

interface Assets {
  logo: string | null;
  signature: string | null;
}

// Column layout of the LR table (widths add up to CONTENT_WIDTH ≈ 446.9).
const COLS = [
  { key: 'sn', title: '#', width: 18, align: 'center' as const },
  { key: 'lr', title: 'LR No. / Date', width: 74 },
  { key: 'route', title: 'Route / Material', width: 118 },
  { key: 'vehicle', title: 'Vehicle', width: 62 },
  { key: 'freight', title: 'Freight', width: 56, align: 'right' as const },
  { key: 'other', title: 'Other Chg.', width: 52, align: 'right' as const },
  { key: 'amount', title: 'Amount', width: 66.9, align: 'right' as const },
];
const FOOTER_SPACE = 250;

export class InvoicePdfBuilder {
  private y = PAGE.margin;

  constructor(
    private readonly doc: Doc,
    private readonly inv: InvoiceDetail,
    private readonly s: Setting,
    private readonly assets: Assets,
  ) {}

  build() {
    this.header();
    this.parties();
    this.table();
    this.totals();
    this.footer();
  }

  private header() {
    const { doc, s } = this;
    let textX = LEFT;
    if (this.assets.logo) {
      doc.image(this.assets.logo, LEFT, this.y, { fit: [54, 54] });
      textX = LEFT + 62;
    }
    const w = 250;
    doc.font(FONT.bold).fontSize(14).fillColor(COLORS.text).text(s.companyName, textX, this.y, { width: w });
    const address = [s.address, [s.city, s.state, s.pincode].filter(Boolean).join(', ')].filter(Boolean).join('\n');
    doc.font(FONT.regular).fontSize(7.5).fillColor(COLORS.muted).text(address, textX, doc.y + 2, { width: w });
    const ids = [s.gstin && `GSTIN: ${s.gstin}`, s.pan && `PAN: ${s.pan}`].filter(Boolean).join('   ');
    const contact = [s.phone && `Ph: ${s.phone}`, s.email].filter(Boolean).join('   ');
    doc.text([ids, contact].filter(Boolean).join('\n'), textX, doc.y + 1, { width: w });
    const leftBottom = Math.max(doc.y, this.y + 54);

    const bx = RIGHT - 130;
    box(doc, bx, this.y, 130, 54, COLORS.fill);
    doc.font(FONT.bold).fontSize(11).fillColor(COLORS.accent).text('TAX INVOICE', bx, this.y + 8, { width: 130, align: 'center' });
    doc.font(FONT.regular).fontSize(7).fillColor(COLORS.muted).text('Original for Recipient', bx, this.y + 23, { width: 130, align: 'center' });
    doc.font(FONT.bold).fontSize(8.5).fillColor(COLORS.text).text(this.inv.invoiceNo, bx, this.y + 35, { width: 130, align: 'center' });

    this.y = leftBottom + 10;
    hline(doc, this.y);
    this.y += 8;
  }

  private parties() {
    const { doc, inv, s } = this;
    const c = inv.customer;
    const half = CONTENT_WIDTH / 2 - 6;
    const top = this.y;

    doc.font(FONT.regular).fontSize(6.5).fillColor(COLORS.muted).text('BILL TO', LEFT, top);
    doc.font(FONT.bold).fontSize(9.5).fillColor(COLORS.text).text(c.name, LEFT, top + 9, { width: half });
    const addr = [c.address, [c.city, c.state, c.pincode].filter(Boolean).join(', ')].filter(Boolean).join('\n');
    doc.font(FONT.regular).fontSize(7.5).fillColor(COLORS.text).text(addr || '-', LEFT, doc.y + 2, { width: half });
    if (c.gstin) doc.font(FONT.bold).text(`GSTIN: ${c.gstin}`, LEFT, doc.y + 2, { width: half });
    const leftEnd = doc.y;

    const rx = LEFT + CONTENT_WIDTH / 2 + 6;
    const colW = half / 2 - 4;
    let ry = field(doc, 'Invoice Date', formatDateIN(inv.invoiceDate), rx, top, colW);
    field(doc, 'Financial Year', inv.financialYear, rx + colW + 8, top, colW);
    const ry2 = field(doc, 'Place of Supply', c.state || s.state, rx, ry, colW);
    field(doc, 'SAC Code', s.sacCode, rx + colW + 8, ry, colW);
    ry = field(doc, 'Reverse Charge', inv.reverseCharge ? 'Yes' : 'No', rx, ry2, colW);
    field(doc, 'Total LRs', String(inv.items.length), rx + colW + 8, ry2, colW);

    this.y = Math.max(leftEnd, ry) + 10;
  }

  private tableHeader() {
    const { doc } = this;
    box(doc, LEFT, this.y, CONTENT_WIDTH, 16, COLORS.fill);
    let x = LEFT;
    doc.font(FONT.bold).fontSize(7).fillColor(COLORS.text);
    for (const col of COLS) {
      doc.text(col.title, x + 3, this.y + 5, { width: col.width - 6, align: col.align ?? 'left' });
      x += col.width;
    }
    this.y += 16;
  }

  private table() {
    const { doc } = this;
    this.tableHeader();

    this.inv.items.forEach((item, i) => {
      const c = item.consignment;
      const other = round2(
        toNum(c.extraCharges) + toNum(c.detentionCharges) + toNum(c.changeDeliveryCharges) + toNum(c.unloadingCharges),
      );
      const route = [`${c.fromLocation} to ${c.toLocation}`, c.actualDestination && `Dest: ${c.actualDestination}`, c.materialType]
        .filter(Boolean)
        .join('\n');
      const lr = [c.lrNo, formatDateIN(c.consignmentDate), c.consignorInvoiceNos.length ? `Inv: ${c.consignorInvoiceNos.join(', ')}` : '']
        .filter(Boolean)
        .join('\n');
      const cells: Record<string, string> = {
        sn: String(i + 1),
        lr,
        route,
        vehicle: `${c.vehicleNo}\n${c.loadType}`,
        freight: inr(toNum(c.srlRate)),
        other: other ? inr(other) : '-',
        amount: inr(toNum(item.taxableAmount)),
      };

      doc.font(FONT.regular).fontSize(7.2);
      const rowH = Math.max(...COLS.map((col) => doc.heightOfString(cells[col.key], { width: col.width - 6 }))) + 8;

      if (this.y + rowH > PAGE.height - PAGE.margin - 20) {
        doc.addPage();
        this.y = PAGE.margin;
        this.tableHeader();
      }

      let x = LEFT;
      for (const col of COLS) {
        doc.font(col.key === 'amount' ? FONT.bold : FONT.regular).fillColor(COLORS.text);
        doc.text(cells[col.key], x + 3, this.y + 4, { width: col.width - 6, align: col.align ?? 'left' });
        x += col.width;
      }
      this.y += rowH;
      hline(doc, this.y);
    });
  }

  private totals() {
    const { doc, inv, s } = this;
    if (this.y + FOOTER_SPACE > PAGE.height - PAGE.margin) {
      doc.addPage();
      this.y = PAGE.margin;
    }
    this.y += 8;

    const taxable = toNum(inv.taxableAmount);
    const gst = toNum(inv.gstAmount);
    const rate = toNum(inv.gstRate);
    const inter = isInterState(s, inv.customer);

    const rows: Array<[string, string, boolean?]> = [['Taxable Value', inr(taxable)]];
    if (inter) rows.push([`IGST @ ${rate}%`, inr(gst)]);
    else {
      rows.push([`CGST @ ${rate / 2}%`, inr(round2(gst / 2))]);
      rows.push([`SGST @ ${rate / 2}%`, inr(round2(gst - round2(gst / 2)))]);
    }
    rows.push(['Invoice Value', inr(round2(taxable + gst))]);
    if (inv.reverseCharge) rows.push(['Less: GST under RCM', `(${inr(gst)})`]);
    rows.push(['Amount Payable (Rs.)', inr(toNum(inv.totalAmount)), true]);

    const tx = RIGHT - 210;
    const top = this.y;
    for (const [label, value, strong] of rows) {
      if (strong) box(doc, tx, this.y - 2, 210, 16, COLORS.fill);
      doc.font(strong ? FONT.bold : FONT.regular).fontSize(strong ? 8.5 : 7.8).fillColor(COLORS.text);
      doc.text(label, tx + 4, this.y + 2, { width: 130 });
      doc.text(value, tx + 134, this.y + 2, { width: 72, align: 'right' });
      this.y += strong ? 18 : 13;
    }

    const wordsW = CONTENT_WIDTH - 222;
    doc.font(FONT.regular).fontSize(6.5).fillColor(COLORS.muted).text('AMOUNT IN WORDS', LEFT, top);
    doc.font(FONT.bold).fontSize(8).fillColor(COLORS.text).text(amountInWords(toNum(inv.totalAmount)), LEFT, top + 9, { width: wordsW });
    if (inv.reverseCharge) {
      doc.font(FONT.regular).fontSize(7).fillColor(COLORS.muted)
        .text('Tax is payable on reverse charge basis by the recipient.', LEFT, doc.y + 4, { width: wordsW });
    }
    this.y = Math.max(this.y, doc.y) + 10;
    hline(doc, this.y);
    this.y += 8;
  }

  private footer() {
    const { doc, inv, s } = this;
    const top = this.y;
    const leftW = CONTENT_WIDTH - 180;

    doc.font(FONT.regular).fontSize(6.5).fillColor(COLORS.muted).text('BANK DETAILS', LEFT, top);
    const bank = [
      s.bankName && `Bank: ${s.bankName}`,
      s.bankAccountNo && `A/c No: ${s.bankAccountNo}`,
      s.bankIfsc && `IFSC: ${s.bankIfsc}`,
      s.bankBranch && `Branch: ${s.bankBranch}`,
    ].filter(Boolean).join('\n');
    doc.font(FONT.regular).fontSize(7.5).fillColor(COLORS.text).text(bank || '-', LEFT, top + 9, { width: leftW });

    if (s.invoiceTerms) {
      doc.font(FONT.regular).fontSize(6.5).fillColor(COLORS.muted).text('TERMS & CONDITIONS', LEFT, doc.y + 8);
      doc.font(FONT.regular).fontSize(6.8).fillColor(COLORS.text).text(s.invoiceTerms, LEFT, doc.y + 2, { width: leftW });
    }

    const sx = RIGHT - 170;
    doc.font(FONT.bold).fontSize(8).fillColor(COLORS.text).text(`For ${s.companyName}`, sx, top, { width: 170, align: 'right' });
    const approved = inv.status === 'APPROVED';
    if (approved && this.assets.signature) {
      doc.image(this.assets.signature, RIGHT - 120, top + 14, { fit: [120, 42], align: 'right' });
    }
    doc.font(FONT.regular).fontSize(7.5).text('Authorised Signatory', sx, top + 62, { width: 170, align: 'right' });
    if (approved && inv.approvedAt) {
      const when = inv.approvedAt.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' });
      doc.font(FONT.regular).fontSize(6.3).fillColor(COLORS.muted)
        .text(`Approved by ${inv.approvedBy?.name ?? 'Admin'} on ${when}`, sx, top + 73, { width: 170, align: 'right' });
    }

    doc.font(FONT.regular).fontSize(6.3).fillColor(COLORS.muted)
      .text('This is a computer generated invoice.', LEFT, PAGE.height - PAGE.margin - 10, { width: CONTENT_WIDTH, align: 'center' });
  }
}
