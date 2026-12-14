import ExcelJS from 'exceljs';
import { ReportResult } from './report.types';

const MONEY_FMT = '#,##,##0.00';

/** Turn any report into a formatted .xlsx: title, period, summary, header, rows and a totals row. */
export async function reportToExcel(report: ReportResult, companyName: string): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = companyName;
  wb.created = new Date();
  const ws = wb.addWorksheet(report.title.slice(0, 31), { views: [{ state: 'frozen', ySplit: 6 }] });

  const lastCol = Math.max(report.columns.length, 2);
  ws.mergeCells(1, 1, 1, lastCol);
  ws.getCell(1, 1).value = companyName;
  ws.getCell(1, 1).font = { bold: true, size: 14 };
  ws.mergeCells(2, 1, 2, lastCol);
  ws.getCell(2, 1).value = `${report.title} — ${report.subtitle}`;
  ws.getCell(2, 1).font = { bold: true, size: 11, color: { argb: 'FF374151' } };

  ws.mergeCells(3, 1, 3, lastCol);
  ws.getCell(3, 1).value = report.summary
    .map((s) => `${s.label}: ${s.type === 'money' ? `Rs. ${s.value.toLocaleString('en-IN')}` : s.value}${s.type === 'percent' ? '%' : ''}`)
    .join('    |    ');
  ws.getCell(3, 1).font = { size: 9, color: { argb: 'FF6B7280' } };

  const headerRow = ws.getRow(5);
  report.columns.forEach((c, i) => {
    const cell = headerRow.getCell(i + 1);
    cell.value = c.header;
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1F2937' } };
    cell.alignment = { vertical: 'middle', horizontal: c.type === 'text' || c.type === 'date' ? 'left' : 'right' };
    ws.getColumn(i + 1).width = c.width ?? (c.type === 'money' ? 15 : 12);
  });
  headerRow.height = 20;

  let r = 6;
  for (const row of report.rows) {
    const xRow = ws.getRow(r++);
    report.columns.forEach((c, i) => {
      const cell = xRow.getCell(i + 1);
      const v = row[c.key];
      if (v === null || v === undefined || v === '') return;
      if (c.type === 'date') {
        cell.value = new Date(`${v}T00:00:00Z`);
        cell.numFmt = 'dd-mm-yyyy';
      } else if (c.type === 'money') {
        cell.value = Number(v);
        cell.numFmt = MONEY_FMT;
      } else if (c.type === 'percent') {
        cell.value = Number(v) / 100;
        cell.numFmt = '0.00%';
      } else {
        cell.value = v;
      }
    });
  }

  if (report.columns.some((c) => c.total) && report.rows.length) {
    const totalRow = ws.getRow(r);
    totalRow.getCell(1).value = 'Total';
    report.columns.forEach((c, i) => {
      if (!c.total) return;
      const letter = ws.getColumn(i + 1).letter;
      const cell = totalRow.getCell(i + 1);
      cell.value = { formula: `SUM(${letter}6:${letter}${r - 1})` };
      cell.numFmt = c.type === 'money' ? MONEY_FMT : '0';
    });
    totalRow.font = { bold: true };
    totalRow.eachCell((cell) => {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF3F4F6' } };
      cell.border = { top: { style: 'thin', color: { argb: 'FF9CA3AF' } } };
    });
  }

  ws.autoFilter = { from: { row: 5, column: 1 }, to: { row: 5, column: report.columns.length } };
  return Buffer.from(await wb.xlsx.writeBuffer());
}
