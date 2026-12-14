'use client';

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Check, ChevronsUpDown, Plus } from 'lucide-react';
import { cn } from '@/lib/cn';

export interface ComboOption {
  value: string;
  label: string;
  hint?: string;
}

interface ComboboxProps {
  value: string;
  onChange: (value: string) => void;
  options: ComboOption[];
  placeholder?: string;
  invalid?: boolean;
  id?: string;
  /** Free-text mode: whatever is typed becomes the value (used for "Type of Material"). */
  creatable?: boolean;
  /** Shown as the last option, e.g. "+ Add new transporter". */
  footerAction?: { label: string; onClick: () => void };
  disabled?: boolean;
}

/** Searchable select. Keyboard: ↑ ↓ to move, Enter to pick, Esc to close. */
export function Combobox({ value, onChange, options, placeholder, invalid, id, creatable, footerAction, disabled }: ComboboxProps) {
  const listId = useId();
  const root = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);

  const selected = options.find((o) => o.value === value);
  const display = creatable ? value : (selected?.label ?? '');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((o) => o.label.toLowerCase().includes(q) || o.hint?.toLowerCase().includes(q));
  }, [options, query]);

  const exactExists = options.some((o) => o.label.toLowerCase() === query.trim().toLowerCase());
  const showCreate = creatable && query.trim() && !exactExists;

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, []);

  useEffect(() => setActive(0), [query, open]);

  function pick(option: ComboOption) {
    onChange(creatable ? option.label : option.value);
    setQuery('');
    setOpen(false);
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setOpen(true);
      setActive((i) => Math.min(i + 1, filtered.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter' && open) {
      e.preventDefault();
      if (filtered[active]) pick(filtered[active]);
      else if (showCreate) pick({ value: query.trim(), label: query.trim() });
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  }

  return (
    <div ref={root} className="relative">
      <input
        id={id}
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-invalid={invalid || undefined}
        autoComplete="off"
        disabled={disabled}
        value={open ? query || (creatable ? value : '') : display}
        placeholder={open && !creatable ? display || placeholder : placeholder}
        onFocus={() => {
          setOpen(true);
          if (creatable) setQuery(value);
        }}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
          if (creatable) onChange(e.target.value);
        }}
        onKeyDown={onKeyDown}
        className={cn(
          'h-11 w-full rounded-xl border border-line bg-white pl-3.5 pr-9 text-[15px] outline-none transition-shadow sm:h-10 sm:text-sm',
          'placeholder:text-zinc-400 focus:border-brand-500 focus:ring-4 focus:ring-brand-500/15 disabled:bg-zinc-50',
          'aria-[invalid=true]:border-red-400',
        )}
      />
      <ChevronsUpDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-ink-soft" />

      {open && (
        <ul
          id={listId}
          role="listbox"
          className="animate-fade-in absolute z-40 mt-1.5 max-h-64 w-full overflow-y-auto rounded-xl border border-line bg-white p-1 shadow-[var(--shadow-pop)]"
        >
          {filtered.map((o, i) => (
            <li
              key={o.value}
              role="option"
              aria-selected={o.value === value}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => pick(o)}
              onMouseEnter={() => setActive(i)}
              className={cn(
                'flex cursor-pointer items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm',
                i === active && 'bg-brand-50',
              )}
            >
              <span className="min-w-0">
                <span className="block truncate">{o.label}</span>
                {o.hint && <span className="block truncate text-xs text-ink-soft">{o.hint}</span>}
              </span>
              {(creatable ? o.label === value : o.value === value) && <Check className="size-4 shrink-0 text-brand-600" />}
            </li>
          ))}
          {showCreate && (
            <li
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => pick({ value: query.trim(), label: query.trim() })}
              className="flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-sm text-brand-600 hover:bg-brand-50"
            >
              <Plus className="size-4" /> Use “{query.trim()}”
            </li>
          )}
          {!filtered.length && !showCreate && <li className="px-3 py-2 text-sm text-ink-soft">No matches</li>}
          {footerAction && (
            <li
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                setOpen(false);
                footerAction.onClick();
              }}
              className="mt-1 flex cursor-pointer items-center gap-2 rounded-lg border-t border-line px-3 py-2 text-sm font-medium text-brand-600 hover:bg-brand-50"
            >
              <Plus className="size-4" /> {footerAction.label}
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
