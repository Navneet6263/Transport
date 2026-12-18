import { cn } from '@/lib/cn';
import { fmtDate, inr, round2 } from '@/lib/format';
import type { ColumnType, ReportResult } from '@/lib/types';

export function formatCell(value: string | number | null | undefined, type: ColumnType): string {
  if (value === null || value === undefined || value === '') return '—';
  switch (type) {
    case 'money':
      return inr(Number(value));
    case 'date':
      return fmtDate(String(value));
    case 'percent':
      return `${Number(value).toFixed(2)}%`;
    case 'number':
      return Number(value).toLocaleString('en-IN');
    default:
      return String(value);
  }
}

/** Full-width report table with sticky header and a totals row. Scrolls sideways on small screens. */
export function ReportTable({ report }: { report: ReportResult }) {
  const numeric = (t: ColumnType) => t === 'money' || t === 'number' || t === 'percent';
  const totals = report.columns.map((c) =>
    c.total ? round2(report.rows.reduce((a, r) => a + Number(r[c.key] ?? 0), 0)) : null,
  );

  return (
    <div className="relative max-h-[70vh] overflow-auto print:max-h-none print:overflow-visible">
      <table className="w-full text-sm">
        <thead className="sticky top-0 z-10 bg-white">
          <tr className="border-b border-line text-xs text-ink-soft">
            {report.columns.map((c) => (
              <th key={c.key} className={cn('whitespace-nowrap px-3 py-3 font-medium capitalize first:pl-6 last:pr-6', numeric(c.type) ? 'text-right' : 'text-left')}>
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {report.rows.map((row, i) => (
            <tr key={i} className="border-b border-line/60 hover:bg-zinc-50/70">
              {report.columns.map((c) => (
                <td
                  key={c.key}
                  className={cn('whitespace-nowrap px-3 py-2.5 first:pl-6 last:pr-6', numeric(c.type) && 'text-right tabular')}
                >
                  {formatCell(row[c.key], c.type)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
        {totals.some((t) => t !== null) && report.rows.length > 0 && (
          <tfoot className="sticky bottom-0 bg-zinc-50 font-semibold">
            <tr className="border-t border-line">
              {report.columns.map((c, i) => (
                <td key={c.key} className={cn('whitespace-nowrap px-3 py-3 first:pl-6 last:pr-6', numeric(c.type) && 'text-right tabular')}>
                  {i === 0 ? 'Total' : totals[i] !== null ? formatCell(totals[i], c.type) : ''}
                </td>
              ))}
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}
