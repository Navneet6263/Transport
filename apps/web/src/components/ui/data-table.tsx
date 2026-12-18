'use client';

import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { Skeleton } from './spinner';

export interface Column<T> {
  key: string;
  header: ReactNode;
  cell: (row: T) => ReactNode;
  align?: 'left' | 'right' | 'center';
  className?: string;
  /** Hide on the phone card layout (keep cards short). */
  hideOnMobile?: boolean;
}

interface DataTableProps<T> {
  columns: Column<T>[];
  rows: T[] | undefined;
  rowKey: (row: T) => string;
  loading?: boolean;
  empty?: ReactNode;
  onRowClick?: (row: T) => void;
  /** Phone layout: title line + optional right-hand value for each card. */
  mobileTitle?: (row: T) => ReactNode;
  mobileAside?: (row: T) => ReactNode;
  footer?: ReactNode;
}

/** Table on tablets/desktops, stacked cards on phones – no sideways scrolling on mobile. */
export function DataTable<T>({ columns, rows, rowKey, loading, empty, onRowClick, mobileTitle, mobileAside, footer }: DataTableProps<T>) {
  if (loading && !rows) {
    return (
      <div className="space-y-2 p-5">
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className="h-11 w-full" />
        ))}
      </div>
    );
  }
  if (!rows?.length) return <div className="p-5">{empty}</div>;

  const align = (a?: string) => (a === 'right' ? 'text-right' : a === 'center' ? 'text-center' : 'text-left');
  const mobileCols = columns.filter((c) => !c.hideOnMobile);

  return (
    <>
      <div className="relative hidden overflow-x-auto md:block">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-line text-xs text-ink-soft">
              {columns.map((c) => (
                <th key={c.key} className={cn('whitespace-nowrap px-4 py-3 font-medium capitalize first:pl-6 last:pr-6', align(c.align), c.className)}>
                  {c.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr
                key={rowKey(row)}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                className={cn('border-b border-line/70 last:border-0', onRowClick && 'cursor-pointer hover:bg-zinc-50/80')}
              >
                {columns.map((c) => (
                  <td key={c.key} className={cn('px-4 py-3 align-middle first:pl-6 last:pr-6', align(c.align), c.className)}>
                    {c.cell(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
          {footer}
        </table>
      </div>

      <ul className="divide-y divide-line md:hidden">
        {rows.map((row) => (
          <li key={rowKey(row)}>
            <div
              role={onRowClick ? 'button' : undefined}
              tabIndex={onRowClick ? 0 : undefined}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
              onKeyDown={onRowClick ? (e) => e.key === 'Enter' && onRowClick(row) : undefined}
              className={cn('px-5 py-4', onRowClick && 'active:bg-zinc-50')}
            >
              {mobileTitle && (
                <div className="mb-2 flex items-start justify-between gap-3">
                  <div className="min-w-0 font-medium">{mobileTitle(row)}</div>
                  {mobileAside && <div className="shrink-0 text-right">{mobileAside(row)}</div>}
                </div>
              )}
              <dl className="grid grid-cols-2 gap-x-4 gap-y-2">
                {mobileCols.map((c) => (
                  <div key={c.key} className="min-w-0">
                    <dt className="text-[11px] uppercase tracking-wide text-ink-soft">{c.header}</dt>
                    <dd className="mt-0.5 truncate text-sm">{c.cell(row)}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
