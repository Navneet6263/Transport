'use client';

import { useState } from 'react';
import { X } from 'lucide-react';
import { cn } from '@/lib/cn';

interface TagInputProps {
  value: string[];
  onChange: (value: string[]) => void;
  max?: number;
  placeholder?: string;
  id?: string;
}

/** Type a value and press Enter / comma to add it as a chip. Paste "A, B, C" to add several. */
export function TagInput({ value, onChange, max = 10, placeholder, id }: TagInputProps) {
  const [draft, setDraft] = useState('');
  const full = value.length >= max;

  function add(raw: string) {
    const parts = raw.split(/[,\n]/).map((s) => s.trim()).filter(Boolean);
    const next = [...value];
    for (const p of parts) if (!next.includes(p) && next.length < max) next.push(p);
    onChange(next);
    setDraft('');
  }

  return (
    <div
      className={cn(
        'flex min-h-11 flex-wrap items-center gap-1.5 rounded-xl border border-line bg-white px-2 py-1.5 sm:min-h-10',
        'focus-within:border-brand-500 focus-within:ring-4 focus-within:ring-brand-500/15',
      )}
    >
      {value.map((tag) => (
        <span key={tag} className="inline-flex items-center gap-1 rounded-lg bg-zinc-100 py-1 pl-2.5 pr-1 text-sm">
          {tag}
          <button
            type="button"
            onClick={() => onChange(value.filter((t) => t !== tag))}
            className="-my-1.5 -mr-1 grid size-7 place-items-center rounded-full text-ink-soft hover:bg-black/10 hover:text-ink"
            aria-label={`Remove ${tag}`}
          >
            <X className="size-3.5" />
          </button>
        </span>
      ))}
      <input
        id={id}
        value={draft}
        disabled={full}
        placeholder={full ? `Maximum ${max} reached` : value.length ? 'Add another…' : placeholder}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ',') {
            e.preventDefault();
            if (draft.trim()) add(draft);
          } else if (e.key === 'Backspace' && !draft && value.length) {
            onChange(value.slice(0, -1));
          }
        }}
        onBlur={() => draft.trim() && add(draft)}
        onPaste={(e) => {
          const text = e.clipboardData.getData('text');
          if (/[,\n]/.test(text)) {
            e.preventDefault();
            add(text);
          }
        }}
        className="h-8 min-w-[8rem] flex-1 bg-transparent px-1.5 text-[15px] outline-none placeholder:text-zinc-400 sm:text-sm"
      />
      <span className="px-1.5 text-xs text-ink-soft tabular">
        {value.length}/{max}
      </span>
    </div>
  );
}
