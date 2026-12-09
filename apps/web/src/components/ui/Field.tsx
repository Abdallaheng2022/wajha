import type { InputHTMLAttributes } from "react";

type Props = InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string; multiline?: boolean };

const box = "mt-1.5 w-full rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-start outline-none transition focus:border-brand focus:bg-white focus:ring-4 focus:ring-brand/10";

/** Labelled form input; `multiline` renders a textarea. */
export function Field({ label, hint, multiline, className = "", ...rest }: Props) {
  return (
    <label className={`block text-sm font-medium text-gray-700 ${className}`}>
      {label}
      {multiline
        ? <textarea name={rest.name} required={rest.required} maxLength={rest.maxLength} rows={3} className={box} />
        : <input {...rest} className={box} />}
      {hint && <span className="mt-1 block text-xs font-normal text-gray-400">{hint}</span>}
    </label>
  );
}
