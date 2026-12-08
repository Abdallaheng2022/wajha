import type { BranchHit } from "@/types/branch";

export function openState(b: Pick<BranchHit, "open_now" | "minutes_to_close">) {
  if (!b.open_now) return "closed" as const;
  return b.minutes_to_close != null && b.minutes_to_close <= 60 ? ("soon" as const) : ("open" as const);
}

const styles = {
  open: "bg-green-50 text-green-700",
  soon: "bg-amber-50 text-amber-700",
  closed: "bg-gray-100 text-gray-500",
};
const dots = { open: "bg-green-500", soon: "bg-amber-500", closed: "bg-gray-400" };

export function OpenBadge({ branch }: { branch: Pick<BranchHit, "open_now" | "minutes_to_close"> }) {
  const s = openState(branch);
  const text = s === "closed" ? "مغلق الآن" : s === "soon" ? `يغلق خلال ${branch.minutes_to_close} د` : "مفتوح الآن";
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium ${styles[s]}`}>
      <span className={`size-1.5 rounded-full ${dots[s]}`} />
      {text}
    </span>
  );
}
