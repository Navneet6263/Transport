'use client';

import { Plus, X } from 'lucide-react';
import { useState } from 'react';
import { Button } from './button';
import { Input } from './input';

interface TagInputProps {
  value: string[];
  onChange: (value: string[]) => void;
  max?: number;
  placeholder?: string;
  id?: string;
  /** Text on the add button, e.g. "Add Invoice No.". */
  addLabel?: string;
  /** Upper-case and strip spaces (LR numbers). */
  upper?: boolean;
}

/**
 * Type a value and tap the Add button (or press Enter). Added values show as chips underneath.
 * Pasting "A, B, C" adds all three.
 */
export function TagInput({ value, onChange, max = 10, placeholder, id, addLabel = 'Add', upper }: TagInputProps) {
  const [draft, setDraft] = useState('');
  const full = value.length >= max;

  function add(raw: string) {
    const parts = raw
      .split(/[,\n]/)
      .map((s) => (upper ? s.replace(/\s+/g, '').toUpperCase() : s.trim()))
      .filter(Boolean);
    const next = [...value];
    for (const p of parts) if (!next.includes(p) && next.length < max) next.push(p);
    onChange(next);
    setDraft('');
  }

  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <Input
          id={id}
          value={draft}
          disabled={full}
          autoComplete="off"
          className={upper ? 'uppercase' : undefined}
          placeholder={full ? `Maximum ${max} reached` : placeholder}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              if (draft.trim()) add(draft);
            }
          }}
          onPaste={(e) => {
            const text = e.clipboardData.getData('text');
            if (/[,\n]/.test(text)) {
              e.preventDefault();
              add(text);
            }
          }}
        />
        <Button type="button" variant="secondary" disabled={full || !draft.trim()} onClick={() => add(draft)} icon={<Plus className="size-4" />}>
          {addLabel}
        </Button>
      </div>
      {value.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {value.map((tag) => (
            <span key={tag} className="inline-flex items-center gap-1 rounded-lg bg-zinc-100 py-1 pl-2.5 pr-1 text-sm">
              {tag}
              <button
                type="button"
                onClick={() => onChange(value.filter((t) => t !== tag))}
                className="-my-1.5 grid size-7 place-items-center rounded-full text-ink-soft hover:bg-black/10 hover:text-ink"
                aria-label={`Remove ${tag}`}
              >
                <X className="size-3.5" />
              </button>
            </span>
          ))}
          <span className="px-1 text-xs text-ink-soft tabular">
            {value.length}/{max}
          </span>
        </div>
      )}
    </div>
  );
}
