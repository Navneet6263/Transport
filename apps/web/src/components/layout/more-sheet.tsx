'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChevronRight } from 'lucide-react';
import { Dialog } from '@/components/ui/dialog';
import { cn } from '@/lib/cn';
import { isActive, NAV } from './nav-config';

/** Phone-only sheet listing every section (the bottom bar only fits four). */
export function MoreSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const pathname = usePathname();
  return (
    <Dialog open={open} onClose={onClose} title="All sections" size="sm">
      <ul className="-mx-2 pb-4">
        {NAV.map(({ href, label, icon: Icon }) => (
          <li key={href}>
            <Link
              href={href}
              onClick={onClose}
              className={cn(
                'flex items-center gap-3 rounded-xl px-3 py-3 text-[15px]',
                isActive(pathname, href) ? 'bg-brand-50 text-brand-700' : 'hover:bg-black/[0.04]',
              )}
            >
              <span className="grid size-9 place-items-center rounded-xl bg-zinc-100">
                <Icon className="size-4.5" />
              </span>
              <span className="flex-1 font-medium">{label}</span>
              <ChevronRight className="size-4 text-ink-soft" />
            </Link>
          </li>
        ))}
      </ul>
    </Dialog>
  );
}
