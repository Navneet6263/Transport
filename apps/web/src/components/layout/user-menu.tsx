'use client';

import { useQueryClient } from '@tanstack/react-query';
import { LogOut, KeyRound } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { api } from '@/lib/api';
import { cn } from '@/lib/cn';
import { useMe } from '@/lib/use-me';

function initials(name: string) {
  return name
    .split(/\s+/)
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

export function UserMenu({ compact }: { compact?: boolean }) {
  const { me } = useMe();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  async function logout() {
    await api('/auth/logout', { method: 'POST' }).catch(() => undefined);
    qc.clear();
    window.location.href = '/login';
  }

  if (!me) return <div className="size-9" />;

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        className={cn('flex w-full items-center gap-3 rounded-xl text-left', !compact && 'p-2 hover:bg-black/[0.04]')}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Account menu for ${me.name}`}
      >
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-gradient-to-br from-brand-500 to-brand-700 text-[13px] font-semibold text-white">
          {initials(me.name)}
        </span>
        {!compact && (
          <span className="min-w-0">
            <span className="block truncate text-sm font-medium">{me.name}</span>
            <span className="block text-xs text-ink-soft">{me.role === 'ADMIN' ? 'Admin' : 'Manager'}</span>
          </span>
        )}
      </button>

      {open && (
        <div
          role="menu"
          className={cn(
            'animate-fade-in absolute z-50 w-56 rounded-2xl border border-line bg-white p-1.5 shadow-[var(--shadow-pop)]',
            compact ? 'right-0 top-11' : 'bottom-14 left-0',
          )}
        >
          <div className="px-3 py-2">
            <p className="truncate text-sm font-medium">{me.name}</p>
            <p className="truncate text-xs text-ink-soft">{me.email}</p>
          </div>
          <Link
            href="/settings?tab=account"
            onClick={() => setOpen(false)}
            role="menuitem"
            className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm hover:bg-black/[0.04]"
          >
            <KeyRound className="size-4 text-ink-soft" /> Change password
          </Link>
          <button onClick={logout} role="menuitem" className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-red-600 hover:bg-red-50">
            <LogOut className="size-4" /> Sign out
          </button>
        </div>
      )}
    </div>
  );
}
