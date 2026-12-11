import { normalize } from "@wajha/search-normalize";
import { arabicSkeleton, trToArabic } from "@/lib/translit";
import { findLocalities, replaceLocalities, type LocalityRow } from "@/server/repositories/localities.repository";
import type { Locality } from "@/types/locality";

/** Spaces removed so "يني بوسنا", "ينيبوسنا" and "Yeni Bosna" all meet "Yenibosna". */
export const localityKey = (s: string) => normalize(s).replace(/\s+/g, "");

/** " k1 k2 ~s1 " — space-padded so a "~skeleton" token can be matched whole. */
function localityKeys(names: string[]): string {
  const ar = names.filter((n) => /[\u0600-\u06ff]/.test(n));
  const all = [...names.map(localityKey), ...ar.map((n) => "~" + arabicSkeleton(n))];
  return ` ${[...new Set(all)].join(" ")} `;
}

export function searchLocalities(q: string, limit = 5): Promise<Locality[]> {
  const key = localityKey(q);
  const skel = arabicSkeleton(q);
  return key.length < 2 ? Promise.resolve([]) : findLocalities(key, skel.length >= 3 ? skel : null, limit);
}

export type LocalitySource = { name: string; ar: string | null; kind: Locality["kind"]; district: string | null; lat: number; lng: number };

export function importLocalities(src: LocalitySource[]): Promise<number> {
  const rows: LocalityRow[] = src.map((a) => ({
    name: a.name, name_ar: a.ar, kind: a.kind, district: a.district, lat: a.lat, lng: a.lng,
    keys: localityKeys([a.name, a.ar, trToArabic(a.name)].filter((v): v is string => !!v)),
  }));
  return replaceLocalities(rows);
}
