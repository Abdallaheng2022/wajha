import type { BranchHit } from "@/types/branch";

type State = Pick<BranchHit, "open_now" | "minutes_to_close" | "has_hours">;

export function openState(b: State) {
  if (!b.has_hours) return "unknown" as const;
  if (!b.open_now) return "closed" as const;
  return b.minutes_to_close != null && b.minutes_to_close <= 60 ? ("soon" as const) : ("open" as const);
}

const styles = {
  open: "bg-green-50 text-green-700",
  soon: "bg-amber-50 text-amber-700",
  closed: "bg-gray-100 text-gray-500",
  unknown: "bg-gray-50 text-gray-400",
};
const dots = { open: "bg-green-500", soon: "bg-amber-500", closed: "bg-gray-400", unknown: "bg-gray-300" };

export function OpenBadge({ branch }: { branch: State }) {
  const s = openState(branch);
  const text = s === "unknown" ? "الساعات غير معروفة" : s === "closed" ? "مغلق الآن" : s === "soon" ? `يغلق خلال ${branch.minutes_to_close} د` : "مفتوح الآن";
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium ${styles[s]}`}>
      <span className={`size-1.5 rounded-full ${dots[s]}`} />
      {text}
    </span>
  );
}
