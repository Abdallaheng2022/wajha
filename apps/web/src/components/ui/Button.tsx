import type { AnchorHTMLAttributes } from "react";

const variants = {
  primary: "bg-brand text-white",
  success: "bg-green-600 text-white",
  outline: "border border-brand text-brand",
} as const;

type Props = AnchorHTMLAttributes<HTMLAnchorElement> & { variant?: keyof typeof variants };

/** Link styled as a small action button. */
export function ButtonLink({ variant = "primary", className = "", ...rest }: Props) {
  return <a className={`rounded px-3 py-1.5 text-sm ${variants[variant]} ${className}`} {...rest} />;
}
