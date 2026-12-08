import type { AnchorHTMLAttributes } from "react";

const variants = {
  primary: "bg-brand text-white hover:bg-brand-600",
  success: "bg-[#1fa855] text-white hover:bg-[#1a9049]",
  outline: "border border-gray-200 bg-white text-gray-800 hover:bg-gray-50",
} as const;

type Props = AnchorHTMLAttributes<HTMLAnchorElement> & { variant?: keyof typeof variants };

/** Link styled as an action button. */
export function ButtonLink({ variant = "primary", className = "", ...rest }: Props) {
  return (
    <a className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-sm font-medium transition ${variants[variant]} ${className}`}
      {...rest} />
  );
}
