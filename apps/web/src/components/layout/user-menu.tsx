'use client';

import { useQueryClient } from '@tanstack/react-query';
import { ChevronDown, KeyRound, LogOut } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { api } from '@/lib/api';
import { useMe } from '@/lib/use-me';

function initials(name: string) {
  return name
    .split(/\s+/)
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

function useSignOut() {
  const qc = useQueryClient();
  return async () => {
    await api('/auth/logout', { method: 'POST' }).catch(() => undefined);
    qc.clear();
    window.location.href = '/login';
  };
}

/** One-tap Sign Out in the top-right corner. */
export function SignOutButton() {
  const signOut = useSignOut();
  return (
    <button
      onClick={signOut}
      className="flex h-9 items-center gap-1.5 rounded-xl px-2.5 text-sm font-medium text-red-600 transition-colors hover:bg-red-50"
      aria-label="Sign Out"
    >
      <LogOut className="size-4" />
      <span className="hidden sm:inline">Sign Out</span>
    </button>
  );
}

export function UserMenu() {
  const { me } = useMe();
  const signOut = useSignOut();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  if (!me) return <div className="size-9" />;

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-2.5 rounded-xl p-1 text-left hover:bg-black/[0.04] sm:pr-2"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Account menu for ${me.name}`}
      >
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-gradient-to-br from-brand-500 to-brand-700 text-[12px] font-semibold text-white">
          {initials(me.name)}
        </span>
        <span className="hidden min-w-0 sm:block">
          <span className="block max-w-40 truncate text-sm font-medium leading-tight capitalize">{me.name}</span>
          <span className="block text-xs leading-tight text-ink-soft">{me.role === 'ADMIN' ? 'Admin' : 'Manager'}</span>
        </span>
        <ChevronDown className="hidden size-3.5 text-ink-soft sm:block" />
      </button>

      {open && (
        <div
          role="menu"
          className="animate-fade-in absolute right-0 top-12 z-50 w-56 rounded-2xl border border-line bg-white p-1.5 shadow-[var(--shadow-pop)]"
        >
          <div className="px-3 py-2">
            <p className="truncate text-sm font-medium capitalize">{me.name}</p>
            <p className="truncate text-xs text-ink-soft">{me.email}</p>
          </div>
          <Link
            href="/settings?tab=account"
            onClick={() => setOpen(false)}
            role="menuitem"
            className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm hover:bg-black/[0.04]"
          >
            <KeyRound className="size-4 text-ink-soft" /> Change Password
          </Link>
          <button onClick={signOut} role="menuitem" className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-red-600 hover:bg-red-50">
            <LogOut className="size-4" /> Sign Out
          </button>
        </div>
      )}
    </div>
  );
}
