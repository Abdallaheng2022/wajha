import { PrayerTimes } from "@/components/PrayerTimes";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { ButtonLink } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { OpenBadge } from "@/components/OpenBadge";
import { trackEvent } from "@/lib/api-client";
import { directionsHref, formatDistance, telHref, whatsappHref } from "@/lib/format";
import type { BranchHit } from "@/types/branch";

type Props = { branch: BranchHit; selected: boolean; onSelect: (id: string) => void };

export function BranchCard({ branch: b, selected, onSelect }: Props) {
  const ref = useRef<HTMLLIElement>(null);
  // When picked from the map, bring the card into view.
  useEffect(() => {
    if (selected) ref.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [selected]);

  const distance = formatDistance(b.distance_m);
  // Public place: its own name is the title and the type ("جامع") the subtitle.
  const title = b.is_public ? b.name ?? b.brand_name : b.brand_name;
  const sub = b.is_public ? [title === b.brand_name ? null : b.brand_name, b.address] : [b.name, b.address];
  return (
    <li ref={ref}
      className={`rounded-2xl border bg-white transition ${selected ? "border-brand shadow-md ring-1 ring-brand" : "border-gray-100 hover:border-gray-200 hover:shadow-sm"}`}>
      <button type="button" onClick={() => onSelect(b.id)} aria-expanded={selected}
        className="flex w-full items-start gap-3 p-3.5 text-start">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-brand-50 text-lg font-bold text-brand">
          {b.is_public ? <Icon name="pin" className="size-5" /> : b.brand_name.trim().charAt(0)}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5">
            <span className="truncate font-semibold text-gray-900">{title}</span>
            {b.verified && (
              <span title="بيانات من العلامة نفسها" className="grid size-4 shrink-0 place-items-center rounded-full bg-brand text-white">
                <Icon name="check" className="size-3" />
              </span>
            )}
          </span>
          <span className="mt-0.5 block truncate text-sm text-gray-500">{sub.filter(Boolean).join(" · ")}</span>
          {b.offer && (
            <span className="mt-2 flex items-center gap-1.5 rounded-lg bg-accent-50 px-2 py-1 text-xs font-medium text-accent">
              <Icon name="tag" className="size-3.5 shrink-0" /><span className="truncate">{b.offer}</span>
            </span>
          )}
          <span className="mt-2 flex items-center gap-2">
            <OpenBadge branch={b} />
            {distance && (
              <span className="inline-flex items-center gap-1 text-xs text-gray-500" dir="ltr">
                {distance}<Icon name="pin" className="size-3.5" />
              </span>
            )}
          </span>
          {b.from_osm && (
            <span className="mt-1.5 block text-[11px] text-gray-400">
              {b.is_public ? "بيانات من OpenStreetMap" : b.verified ? "أصل البيانات من OpenStreetMap" : "بيانات من OpenStreetMap ولم تؤكدها العلامة بعد"}
            </span>
          )}
        </span>
      </button>
      {selected && (
        <div className="flex gap-2 border-t border-gray-100 p-3">
          <ButtonLink variant="primary" href={directionsHref(b.lat, b.lng)} target="_blank" rel="noopener"
            onClick={() => trackEvent("directions", b.id)}>
            <Icon name="route" className="size-4" />الاتجاهات
          </ButtonLink>
          {b.phone && (
            <ButtonLink variant="outline" href={telHref(b.phone)} onClick={() => trackEvent("call", b.id)}>
              <Icon name="phone" className="size-4" />اتصال
            </ButtonLink>
          )}
          {b.whatsapp && (
            <ButtonLink variant="success" href={whatsappHref(b.whatsapp)} target="_blank" rel="noopener"
              onClick={() => trackEvent("whatsapp", b.id)}>
              <Icon name="chat" className="size-4" />واتساب
            </ButtonLink>
          )}
        </div>
      )}
      {selected && b.brand_slug === "public-mosques" && <PrayerTimes lat={b.lat} lng={b.lng} />}
      {selected && !b.verified && !b.is_public && (
        <Link href={`/claim/${b.brand_slug}`}
          className="block border-t border-gray-100 px-3.5 py-2.5 text-xs text-gray-500 hover:bg-gray-50 hover:text-brand">
          هل أنت صاحب «{b.brand_name}»؟ <span className="font-medium text-brand underline">طالِب بصفحتك وحدّث بياناتك</span>
        </Link>
      )}
    </li>
  );
}
