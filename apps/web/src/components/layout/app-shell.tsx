'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { MoreHorizontal } from 'lucide-react';
import { cn } from '@/lib/cn';
import { isActive, NAV } from './nav-config';
import { MoreSheet } from './more-sheet';
import { UserMenu } from './user-menu';

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);
  const current = NAV.find((n) => isActive(pathname, n.href));

  return (
    <div className="min-h-dvh lg:pl-64 print:pl-0">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 print:hidden flex-col border-r border-line bg-white/80 backdrop-blur-xl lg:flex">
        <Link href="/dashboard" className="flex items-center gap-3 px-6 pb-6 pt-7">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icon.svg" alt="" className="size-9 rounded-xl" />
          <div>
            <p className="text-[15px] font-semibold leading-tight tracking-tight">SRL Logistics</p>
            <p className="text-xs text-ink-soft">Transport Management</p>
          </div>
        </Link>
        <nav className="flex-1 space-y-0.5 overflow-y-auto px-3" aria-label="Main">
          {NAV.map(({ href, label, icon: Icon }) => {
            const active = isActive(pathname, href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors',
                  active ? 'bg-brand-50 text-brand-700' : 'text-ink-soft hover:bg-black/[0.04] hover:text-ink',
                )}
              >
                <Icon className="size-4.5" strokeWidth={active ? 2.2 : 1.8} />
                {label}
              </Link>
            );
          })}
        </nav>
        <div className="border-t border-line p-3">
          <UserMenu />
        </div>
      </aside>

      {/* Phone / tablet top bar */}
      <header className="sticky top-0 z-30 flex h-14 print:hidden items-center justify-between border-b border-line bg-canvas/80 px-4 backdrop-blur-xl lg:hidden">
        <Link href="/dashboard" className="flex items-center gap-2.5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icon.svg" alt="" className="size-8 rounded-lg" />
          <span className="text-[15px] font-semibold tracking-tight">{current?.label ?? 'SRL Logistics'}</span>
        </Link>
        <UserMenu compact />
      </header>

      <main className="mx-auto w-full max-w-7xl px-4 pb-28 pt-5 sm:px-6 lg:px-10 lg:pb-12 lg:pt-10">{children}</main>

      {/* Phone bottom tab bar */}
      <nav
        aria-label="Quick"
        className="safe-bottom fixed inset-x-0 bottom-0 z-30 print:hidden border-t border-line bg-white/85 backdrop-blur-xl lg:hidden"
      >
        <div className="mx-auto grid max-w-lg grid-cols-5">
          {NAV.filter((n) => n.primary).map(({ href, short, icon: Icon }) => {
            const active = isActive(pathname, href);
            return (
              <Link
                key={href}
                href={href}
                className={cn('flex flex-col items-center gap-1 py-2 text-[11px] font-medium', active ? 'text-brand-600' : 'text-ink-soft')}
              >
                <Icon className="size-5.5" strokeWidth={active ? 2.2 : 1.8} />
                {short}
              </Link>
            );
          })}
          <button
            onClick={() => setMoreOpen(true)}
            className={cn(
              'flex flex-col items-center gap-1 py-2 text-[11px] font-medium',
              NAV.some((n) => !n.primary && isActive(pathname, n.href)) ? 'text-brand-600' : 'text-ink-soft',
            )}
          >
            <MoreHorizontal className="size-5.5" />
            More
          </button>
        </div>
      </nav>
      <MoreSheet open={moreOpen} onClose={() => setMoreOpen(false)} />
    </div>
  );
}
