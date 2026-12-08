import type { ReactNode } from "react";

type Props = { active?: boolean; onClick: () => void; children: ReactNode; label?: string };

/** Toggleable filter chip. */
export function Chip({ active = false, onClick, children, label }: Props) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active} aria-label={label}
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium transition
        ${active ? "border-brand bg-brand text-white" : "border-gray-200 bg-white text-gray-700 hover:border-brand-100 hover:bg-brand-50"}`}>
      {children}
    </button>
  );
}
