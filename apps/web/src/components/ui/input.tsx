import { forwardRef, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/cn';

const base =
  'w-full rounded-xl border border-line bg-white px-3.5 text-[15px] text-ink placeholder:text-zinc-400 ' +
  'transition-shadow outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-500/15 ' +
  'disabled:bg-zinc-50 disabled:text-ink-soft aria-[invalid=true]:border-red-400 aria-[invalid=true]:ring-red-500/10 sm:text-sm';

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  invalid?: boolean;
  /** Small adornment shown inside the field on the left, e.g. "₹". */
  leading?: ReactNode;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input({ className, invalid, leading, ...props }, ref) {
  if (leading) {
    return (
      <div className="relative">
        <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-sm text-ink-soft">{leading}</span>
        <input ref={ref} aria-invalid={invalid || undefined} className={cn(base, 'h-11 pl-8 sm:h-10', className)} {...props} />
      </div>
    );
  }
  return <input ref={ref} aria-invalid={invalid || undefined} className={cn(base, 'h-11 sm:h-10', className)} {...props} />;
});

interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  invalid?: boolean;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea({ className, invalid, ...props }, ref) {
  return <textarea ref={ref} aria-invalid={invalid || undefined} className={cn(base, 'min-h-22 py-2.5', className)} {...props} />;
});

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  invalid?: boolean;
  /** Classes for the wrapper, e.g. grid spans. */
  wrapperClassName?: string;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select({ className, wrapperClassName, invalid, children, ...props }, ref) {
  return (
    <div className={cn('relative', wrapperClassName)}>
      <select
        ref={ref}
        aria-invalid={invalid || undefined}
        className={cn(base, 'h-11 cursor-pointer appearance-none pr-9 sm:h-10', className)}
        {...props}
      >
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-ink-soft" />
    </div>
  );
});
