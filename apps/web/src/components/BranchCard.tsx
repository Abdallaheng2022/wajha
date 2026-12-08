import { ButtonLink } from "@/components/ui/Button";
import { OpenBadge } from "@/components/OpenBadge";
import { trackEvent } from "@/lib/api-client";
import { formatDistance, geoHref, telHref, whatsappHref } from "@/lib/format";
import type { BranchHit } from "@/types/branch";

type Props = { branch: BranchHit; selected: boolean; onSelect: (id: string) => void };

export function BranchCard({ branch: b, selected, onSelect }: Props) {
  return (
    <li className={`border-b ${selected ? "bg-amber-50" : ""}`}>
      <button type="button" onClick={() => onSelect(b.id)} aria-expanded={selected}
        className="block w-full px-4 py-3 text-start hover:bg-gray-50">
        <span className="flex items-baseline justify-between gap-2">
          <span className="font-semibold">
            {b.brand_name}
            {b.verified && <span title="بيانات من العلامة نفسها" className="ms-1 text-sm text-green-600">✓ موثّق</span>}
          </span>
          <span className="shrink-0 text-sm text-gray-500" dir="ltr">{formatDistance(b.distance_m)}</span>
        </span>
        <span className="block text-sm text-gray-600">{b.name} · {b.address}</span>
        <span className="mt-1 block text-sm"><OpenBadge branch={b} /></span>
      </button>
      {selected && (
        <div className="flex gap-2 px-4 pb-3">
          {b.phone && <ButtonLink href={telHref(b.phone)} onClick={() => trackEvent("call", b.id)}>اتصال</ButtonLink>}
          {b.whatsapp && (
            <ButtonLink variant="success" href={whatsappHref(b.whatsapp)} target="_blank" rel="noopener"
              onClick={() => trackEvent("whatsapp", b.id)}>واتساب</ButtonLink>
          )}
          <ButtonLink variant="outline" href={geoHref(b.lat, b.lng)} onClick={() => trackEvent("directions", b.id)}>
            اتجاهات
          </ButtonLink>
        </div>
      )}
    </li>
  );
}
