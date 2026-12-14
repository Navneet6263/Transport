import PDFDocument from 'pdfkit';

export type Doc = InstanceType<typeof PDFDocument>;

// ISO B5 = 176 × 250 mm = 498.90 × 708.66 pt
export const PAGE = { width: 498.9, height: 708.66, margin: 26 };
export const CONTENT_WIDTH = PAGE.width - PAGE.margin * 2;
export const LEFT = PAGE.margin;
export const RIGHT = PAGE.width - PAGE.margin;

export const COLORS = {
  text: '#111827',
  muted: '#6B7280',
  line: '#D1D5DB',
  fill: '#F3F4F6',
  accent: '#1D4ED8',
};

export const FONT = { regular: 'Helvetica', bold: 'Helvetica-Bold' };

export function inr(value: number): string {
  return value.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function hline(doc: Doc, y: number, x1 = LEFT, x2 = RIGHT) {
  doc.save().strokeColor(COLORS.line).lineWidth(0.6).moveTo(x1, y).lineTo(x2, y).stroke().restore();
}

export function box(doc: Doc, x: number, y: number, w: number, h: number, fill?: string) {
  doc.save().lineWidth(0.6).strokeColor(COLORS.line);
  if (fill) doc.fillColor(fill).rect(x, y, w, h).fillAndStroke(fill, COLORS.line);
  else doc.rect(x, y, w, h).stroke();
  doc.restore();
}

/** Small grey label above a value; returns the y after the value. */
export function field(doc: Doc, label: string, value: string, x: number, y: number, width: number): number {
  doc.font(FONT.regular).fontSize(6.5).fillColor(COLORS.muted).text(label.toUpperCase(), x, y, { width });
  const vy = y + 8;
  doc.font(FONT.bold).fontSize(8).fillColor(COLORS.text).text(value || '-', x, vy, { width });
  return vy + doc.heightOfString(value || '-', { width }) + 3;
}

/** Same state → CGST + SGST; different state → IGST. GSTIN state codes win over typed state names. */
export function isInterState(
  company: { gstin: string; state: string },
  customer: { gstin: string; state: string },
): boolean {
  if (company.gstin.length >= 2 && customer.gstin.length >= 2) {
    return company.gstin.slice(0, 2) !== customer.gstin.slice(0, 2);
  }
  const a = company.state.trim().toLowerCase();
  const b = customer.state.trim().toLowerCase();
  return !!a && !!b && a !== b;
}

export function watermark(doc: Doc, text: string) {
  doc.save();
  doc.rotate(-35, { origin: [PAGE.width / 2, PAGE.height / 2] });
  doc.font(FONT.bold).fontSize(64).fillColor('#DC2626').opacity(0.08);
  doc.text(text, 0, PAGE.height / 2 - 40, { width: PAGE.width, align: 'center' });
  doc.restore();
}

export function toBuffer(doc: Doc): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    doc.on('data', (c: Buffer) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    doc.end();
  });
}
