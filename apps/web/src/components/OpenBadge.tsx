import type { BranchHit } from "@/types/branch";

export function OpenBadge({ branch }: { branch: Pick<BranchHit, "open_now" | "minutes_to_close"> }) {
  if (!branch.open_now) return <span className="text-gray-500">مغلق الآن</span>;
  if (branch.minutes_to_close != null && branch.minutes_to_close <= 60)
    return <span className="font-medium text-amber-600">يغلق بعد {branch.minutes_to_close} دقيقة</span>;
  return <span className="font-medium text-green-700">مفتوح الآن</span>;
}
