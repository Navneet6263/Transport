const inrFmt = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const inrShort = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });

/** ₹ 1,25,000.00 */
export function inr(value: number | null | undefined): string {
  return `₹${inrFmt.format(value ?? 0)}`;
}

/** Compact rupees for KPI tiles: ₹1.2L, ₹3.4Cr, ₹950 */
export function inrCompact(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1e7) return `₹${(value / 1e7).toFixed(2)}Cr`;
  if (abs >= 1e5) return `₹${(value / 1e5).toFixed(2)}L`;
  return `₹${inrShort.format(value)}`;
}

/** "2026-12-10" or ISO datetime → "10 Dec 2026" */
export function fmtDate(value: string | null | undefined): string {
  if (!value) return '—';
  const d = new Date(value.length === 10 ? `${value}T00:00:00Z` : value);
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

export function fmtDateTime(value: string | null | undefined): string {
  if (!value) return '—';
  return new Date(value).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
}

/** Today's date in the user's timezone as YYYY-MM-DD (for <input type="date">). */
export function todayISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function firstOfMonthISO(): string {
  return `${todayISO().slice(0, 8)}01`;
}

/** API dates are UTC midnight ISO strings – take the date part for form inputs. */
export function toInputDate(value: string | null | undefined): string {
  return value ? value.slice(0, 10) : '';
}

export function fileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/** Stored form of a vehicle number: letters and digits only, upper case. */
export function normaliseVehicle(value: string): string {
  return value.replace(/[\s/.-]+/g, '').toUpperCase();
}

/** "DD03U9493" → "DD/03/U/9493". Numbers that don't follow the usual pattern are shown as typed. */
export function fmtVehicle(value: string | null | undefined): string {
  if (!value) return '';
  const v = normaliseVehicle(value);
  const m = /^([A-Z]{2})(\d{1,2})([A-Z]{0,3})(\d{1,4})$/.exec(v);
  return m ? [m[1], m[2], m[3], m[4]].filter(Boolean).join('/') : v;
}

/** Main LR No. followed by any extra LR numbers. */
export function lrLabel(c: { lrNo: string; extraLrNos?: string[] }): string {
  return [c.lrNo, ...(c.extraLrNos ?? [])].join(', ');
}

export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}
