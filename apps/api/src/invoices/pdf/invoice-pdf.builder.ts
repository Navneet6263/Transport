import { Setting } from '@prisma/client';
import { amountInWords } from '../../common/utils/amount-in-words';
import { toNum } from '../../common/utils/money';
import { InvoiceDetail } from '../invoice-queries';
import { buildParticulars, ParticularBlock, plainAmount, slashDate, taxRows } from './invoice-lines';
import { CONTENT_WIDTH, Doc, isInterState, LEFT, PAGE, RIGHT } from './pdf-helpers';

interface Assets {
  logo: string | null;
  signature: string | null;
  /** The built-in SRL artwork already carries the tagline, so it must not be printed twice. */
  logoHasTagline?: boolean;
}

/**
 * Tax invoice laid out like SRL Logistics' own invoices (B5, bordered boxes,
 * Particulars / Rate / Amount, CGST-SGST-IGST "RCM" rows, PAN/GSTIN, RCM note and bank line).
 */
const INK = '#111111';
const NAVY = '#0A2F41';
const RED = '#C00000';
const BOLD = 'Helvetica-Bold';
const REG = 'Helvetica';
const ITALIC_BOLD = 'Helvetica-BoldOblique';

const FRAME = { x: LEFT - 8, y: 14, w: CONTENT_WIDTH + 16, h: PAGE.height - 28 };
const COL = { rate: 56, amount: 70 };
const PART_W = CONTENT_WIDTH - COL.rate - COL.amount;
const X_RATE = LEFT + PART_W;
const X_AMOUNT = X_RATE + COL.rate;
const LINE_H = 17;
const BODY_FONT = 9.5;

export class InvoicePdfBuilder {
  private y = 0;
  private readonly rcm: boolean;

  constructor(
    private readonly doc: Doc,
    private readonly inv: InvoiceDetail,
    private readonly s: Setting,
    private readonly assets: Assets,
  ) {
    this.rcm = inv.reverseCharge;
  }

  build() {
    this.frame();
    this.header();
    this.parties();
    this.particulars(buildParticulars(this.inv));
  }

  private stroke(width = 0.8) {
    return this.doc.lineWidth(width).strokeColor(INK);
  }

  private frame() {
    // Everything is positioned by hand; without this PDFKit starts a new page for text near the bottom edge.
    this.doc.page.margins.bottom = 0;
    this.stroke(1.4).rect(FRAME.x, FRAME.y, FRAME.w, FRAME.h).stroke();
  }

  /** Company name in the logo colours: first word navy, the rest red ("SRL Logistics"). */
  private brandName(text: string, x: number, y: number, size: number, opts: { align?: 'right' } = {}) {
    const { doc } = this;
    const [first, ...rest] = text.split(' ');
    doc.font(BOLD).fontSize(size);
    const full = doc.widthOfString(text);
    const startX = opts.align === 'right' ? x - full : x;
    doc.fillColor(NAVY).text(first, startX, y, { lineBreak: false });
    if (rest.length) doc.fillColor(RED).text(` ${rest.join(' ')}`, startX + doc.widthOfString(first), y, { lineBreak: false });
    doc.fillColor(INK);
  }

  private header() {
    const { doc, s } = this;
    doc.font(BOLD).fontSize(10.6).fillColor(INK).text('TAX INVOICE', LEFT, 24, { width: CONTENT_WIDTH, align: 'center' });

    // Same proportions as the client's own invoice: logo block on the left ~38 % of the frame, details from ~54 %.
    const top = 44;
    const logoX = FRAME.x + 46;
    const logoW = 174;
    const logoH = 88;
    let leftBottom = top;
    if (this.assets.logo) {
      doc.image(this.assets.logo, logoX, top, { fit: [logoW, logoH], align: 'center', valign: 'center' });
      leftBottom = top + logoH;
    }
    if (s.tagline && !this.assets.logoHasTagline) {
      doc.font(ITALIC_BOLD).fontSize(9).text(`" ${s.tagline.replace(/^"|"$/g, '')} "`, logoX, leftBottom + 2, { width: logoW, align: 'center' });
      leftBottom = doc.y;
    }

    const rx = FRAME.x + 244;
    const rw = RIGHT - rx;
    this.brandName(s.companyName, rx, top, 23);
    const phone = /^\d{10}$/.test(s.phone) ? `+91 ${s.phone}` : s.phone;
    const cityLine = [s.city && `${s.city}${s.pincode ? `: - ${s.pincode}` : ''}`, phone && `Mob.: - ${phone}`].filter(Boolean).join(' ');
    const lines = [s.address, cityLine, s.website && `Web Site:- ${s.website}`, s.email && `Email: - ${s.email}`].filter(Boolean);
    doc.font(REG).fontSize(9.6).fillColor(INK);
    let y = top + 29;
    for (const [i, line] of lines.entries()) {
      doc.text(line, rx, y, { width: rw });
      y = doc.y + (i === 0 ? 8 : 3.5);
    }
    this.y = Math.max(leftBottom, y) + 8;
  }

  private parties() {
    const { doc, inv } = this;
    const c = inv.customer;
    const top = this.y;
    const leftW = CONTENT_WIDTH * 0.5 - 8;
    const rx = LEFT + CONTENT_WIDTH * 0.5 + 8;
    const rw = RIGHT - rx;
    const boxH = 21;
    const gap = 5;

    // Bill To
    const pad = 6;
    doc.font(BOLD).fontSize(8.5).text('Bill To,', LEFT + pad, top + pad, { width: leftW - pad * 2 });
    doc.font(BOLD).fontSize(9).text(c.name, LEFT + pad, doc.y + 1.5, { width: leftW - pad * 2 });
    const addr = [c.address, [c.city, c.state, c.pincode].filter(Boolean).join(', ')].filter(Boolean).join('\n');
    if (addr) doc.font(REG).fontSize(7.4).text(addr, LEFT + pad, doc.y + 1.5, { width: leftW - pad * 2 });
    if (c.gstin) doc.font(BOLD).fontSize(8).text(`GSTIN No. ${c.gstin}`, LEFT + pad, doc.y + 2, { width: leftW - pad * 2 });
    const rightH = boxH * 3 + gap * 2;
    const leftH = Math.max(doc.y + pad - top, rightH);
    this.stroke().rect(LEFT, top, leftW, leftH).stroke();

    // Invoice No. / Date / Cash – Credit
    const row = (y: number, label: string, value: string) => {
      this.stroke().rect(rx, y, rw, boxH).stroke();
      doc.font(BOLD).fontSize(9).text(label, rx + 8, y + 6.5, { lineBreak: false });
      doc.text(value, rx + 82, y + 6.5, { width: rw - 90, lineBreak: false });
    };
    row(top, 'Invoice No.: -', inv.invoiceNo);
    row(top + boxH + gap, 'Date: -', slashDate(inv.invoiceDate));
    const y3 = top + (boxH + gap) * 2;
    const half = (rw - 14) / 2;
    for (const [i, label] of ['Cash', 'Credit'].entries()) {
      const bx = rx + i * (half + 14);
      this.stroke().rect(bx, y3, half, boxH).stroke();
      doc.font(BOLD).fontSize(9).text(label, bx, y3 + 6.5, { width: half, align: 'center' });
      if ((label === 'Cash') === inv.isCash) this.tick(bx + half / 2 + doc.widthOfString(label) / 2 + 5, y3 + 7);
    }
    this.y = top + Math.max(leftH, rightH) + 8;
  }

  /** Pen-style tick mark next to the chosen Cash / Credit box. */
  private tick(x: number, y: number) {
    this.doc.save().lineWidth(1.3).strokeColor('#1D4ED8').moveTo(x, y + 4).lineTo(x + 3, y + 7.5).lineTo(x + 10, y - 1).stroke().restore();
  }

  private tableHeader() {
    const { doc } = this;
    const h = 18;
    this.stroke().rect(LEFT, this.y, CONTENT_WIDTH, h).stroke();
    this.vlines(this.y, this.y + h);
    doc.font(BOLD).fontSize(9).fillColor(INK);
    doc.text('Particulars', LEFT, this.y + 5.5, { width: PART_W, align: 'center' });
    doc.text('Rate', X_RATE, this.y + 5.5, { width: COL.rate, align: 'center' });
    doc.text('Amount', X_AMOUNT, this.y + 5.5, { width: COL.amount, align: 'center' });
    this.y += h;
  }

  private vlines(y1: number, y2: number) {
    this.stroke().moveTo(X_RATE, y1).lineTo(X_RATE, y2).moveTo(X_AMOUNT, y1).lineTo(X_AMOUNT, y2).stroke();
  }

  private blockHeight(block: ParticularBlock) {
    this.doc.font(BOLD).fontSize(BODY_FONT);
    return block.reduce((h, l) => h + Math.max(LINE_H, this.doc.heightOfString(l.text, { width: PART_W - 16 }) + 6), 0) + 8;
  }

  private particulars(blocks: ParticularBlock[]) {
    const { doc } = this;
    const footerH = this.footerHeight();
    this.tableHeader();
    let bodyTop = this.y;
    this.y += 6;

    for (const block of blocks) {
      const lastBottom = PAGE.height - 22 - footerH;
      if (this.y + this.blockHeight(block) > lastBottom && this.y > bodyTop + 10) {
        // Continue on the next page: close this page's table and start a fresh one.
        const end = FRAME.y + FRAME.h - 6;
        this.stroke().rect(LEFT, bodyTop, CONTENT_WIDTH, end - bodyTop).stroke();
        this.vlines(bodyTop, end);
        doc.font(REG).fontSize(7.5).text('Continued on next page…', LEFT + 8, end - 14, { width: PART_W - 16 });
        doc.addPage();
        this.frame();
        doc.font(BOLD).fontSize(9).text(`Invoice No.: - ${this.inv.invoiceNo} (continued)`, LEFT, 26, { width: CONTENT_WIDTH });
        this.y = 44;
        this.tableHeader();
        bodyTop = this.y;
        this.y += 6;
      }
      for (const line of block) this.drawLine(line);
      this.y += 8;
    }

    const taxTop = PAGE.height - 22 - footerH;
    this.stroke().rect(LEFT, bodyTop, CONTENT_WIDTH, taxTop - bodyTop).stroke();
    this.vlines(bodyTop, taxTop);
    this.taxesAndFooter(taxTop);
  }

  private drawLine(line: ParticularBlock[number]) {
    const { doc } = this;
    const x = LEFT + 8;
    const w = PART_W - 16;
    let tx = x;
    if (line.plus) {
      doc.font(BOLD).fontSize(BODY_FONT).text('(+) ', x, this.y, { lineBreak: false });
      tx = x + doc.widthOfString('(+) ');
    }
    doc.font(line.strong ? BOLD : REG).fontSize(BODY_FONT).fillColor(INK);
    doc.text(line.text, tx, this.y, { width: w - (tx - x), underline: !!line.strong });
    const bottom = doc.y;
    doc.font(REG).fontSize(BODY_FONT + 0.5);
    if (line.rate) doc.text(line.rate, X_RATE, this.y, { width: COL.rate, align: 'center' });
    if (line.amount !== undefined) doc.text(plainAmount(line.amount), X_AMOUNT, this.y, { width: COL.amount - 8, align: 'right' });
    this.y = Math.max(bottom + 6, this.y + LINE_H);
  }

  private footerHeight() {
    return 13 * 3 + 22 + 40 + (this.rcm ? 15 : 0) + 15 + (this.s.invoiceTerms ? 30 : 0);
  }

  private taxesAndFooter(top: number) {
    const { doc, inv, s } = this;
    const rows = taxRows(inv, isInterState(s, inv.customer));
    let y = top;
    for (const r of rows) {
      this.stroke(0.6).rect(X_RATE, y, COL.rate, 13).rect(X_AMOUNT, y, COL.amount, 13).stroke();
      doc.font(BOLD).fontSize(7).text(r.label, X_RATE, y + 3.5, { width: COL.rate, align: 'center', underline: r.value === 'RCM' });
      doc.text(r.value, X_AMOUNT, y + 3.5, { width: COL.amount, align: 'center', underline: r.value === 'RCM' });
      y += 13;
    }
    const totalH = 22;
    this.stroke().rect(X_RATE, y, COL.rate, totalH).rect(X_AMOUNT, y, COL.amount, totalH).stroke();
    doc.font(BOLD).fontSize(8.5).text('TOTAL', X_RATE, y + 7, { width: COL.rate, align: 'center' });
    doc.font(REG).fontSize(11).text(plainAmount(toNum(inv.totalAmount)), X_AMOUNT, y + 6, { width: COL.amount - 8, align: 'right' });
    const wordsBottom = y + totalH;
    this.stroke().rect(LEFT, top, PART_W, wordsBottom - top).stroke();
    doc.font(BOLD).fontSize(10).text(`Rs. ${amountInWords(toNum(inv.totalAmount))}.`, LEFT + 8, top + 20, { width: PART_W - 16 });
    y = wordsBottom;

    // PAN / GSTIN · For <company> with the signature (only once the admin has approved).
    const signH = 40;
    this.stroke().rect(LEFT, y, CONTENT_WIDTH, signH).stroke();
    doc.font(BOLD).fontSize(7.8).fillColor(INK);
    doc.text('PAN No:', LEFT + 8, y + 8, { lineBreak: false }).text(s.pan || '-', LEFT + 80, y + 8, { lineBreak: false });
    doc.text('GSTIN No:', LEFT + 8, y + 18, { lineBreak: false }).text(s.gstin || '-', LEFT + 80, y + 18, { lineBreak: false });
    const approved = inv.status === 'APPROVED';
    if (approved && this.assets.signature) {
      doc.image(this.assets.signature, RIGHT - 120, y + 2, { fit: [112, 26], align: 'right' });
    }
    doc.font(BOLD).fontSize(8).fillColor(INK);
    const forW = doc.widthOfString(`For ${s.companyName}`);
    doc.text('For', RIGHT - 8 - forW, y + 29, { lineBreak: false });
    this.brandName(s.companyName, RIGHT - 8, y + 29, 8, { align: 'right' });
    y += signH;

    const band = (text: string, h = 15) => {
      this.stroke().rect(LEFT, y, CONTENT_WIDTH, h).stroke();
      doc.font(BOLD).fontSize(6.8).fillColor(INK).text(text, LEFT + 6, y + 4.5, { width: CONTENT_WIDTH - 12, align: 'center' });
      y += h;
    };
    if (this.rcm) band('GST is payable by the Service Receiver under the Reverse Charge Mechanism (RCM)');
    const bank = [
      s.bankName && `${s.bankName} A/c No.: -${s.bankAccountNo}`,
      !s.bankName && s.bankAccountNo && `A/c No.: -${s.bankAccountNo}`,
      s.bankBranch && `Branch ${s.bankBranch}`,
      s.bankIfsc && `IFSC Code: - ${s.bankIfsc}`,
    ].filter(Boolean).join(' ');
    band(bank || ' ');
    if (s.invoiceTerms) band(s.invoiceTerms.replace(/\s*\n\s*/g, ' · '), 30);
  }
}
