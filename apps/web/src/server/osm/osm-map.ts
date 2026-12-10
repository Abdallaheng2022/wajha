// Pure mapping from OpenStreetMap elements (Overpass JSON) to Wajha brands and branches.
// No I/O here, so the rules can be tested.
import { BRAND_NAMES_AR } from "./brand-names-ar.ts";
import { isBlockedBrand } from "./blocked-brands.ts";

export type OsmElement = {
  type: "node" | "way" | "relation";
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
};

export type OsmBranch = {
  ref: string;               // "node/123"
  name: string | null;
  address: string | null;
  phone: string | null;
  lat: number;
  lng: number;
  category: string;
};

export type OsmBrand = {
  key: string;               // wikidata id, or "name:<lowercase brand>"
  slug: string;
  wikidata: string | null;
  name_tr: string;
  name_ar: string | null;
  name_en: string | null;
  category: string;          // most common category of its branches
  branches: OsmBranch[];
  /** "public": a collection of unbranded places (mosques, pharmacies), never claimable. */
  kind?: "brand" | "public";
};

/** First match wins. Places without a match (ATMs, parking, ...) are skipped. */
const RULES: { slug: string; match: (t: Record<string, string>) => boolean }[] = [
  { slug: "shawarma", match: (t) => /kebab|doner|döner|shawarma/.test(t.cuisine ?? "") },
  { slug: "kunafa", match: (t) => /kunefe|künefe|kunafa/.test(t.cuisine ?? "") },
  { slug: "pharmacy", match: (t) => t.amenity === "pharmacy" },
  { slug: "supermarket", match: (t) => ["supermarket", "convenience", "greengrocer"].includes(t.shop) },
  { slug: "bank", match: (t) => t.amenity === "bank" },
  { slug: "cafe", match: (t) => t.amenity === "cafe" || t.amenity === "ice_cream" },
  { slug: "fast_food", match: (t) => t.amenity === "fast_food" },
  { slug: "restaurant", match: (t) => t.amenity === "restaurant" },
  { slug: "bakery", match: (t) => ["bakery", "pastry", "confectionery"].includes(t.shop) },
  { slug: "fuel", match: (t) => t.amenity === "fuel" },
  { slug: "mobile", match: (t) => t.shop === "mobile_phone" },
  { slug: "clothes", match: (t) => ["clothes", "shoes", "boutique", "fashion_accessories"].includes(t.shop) },
  { slug: "electronics", match: (t) => ["electronics", "computer", "appliance"].includes(t.shop) },
  { slug: "cosmetics", match: (t) => ["cosmetics", "chemist", "perfumery"].includes(t.shop) },
  { slug: "post", match: (t) => t.amenity === "post_office" },
];

export function categoryOf(tags: Record<string, string>): string | null {
  return RULES.find((r) => r.match(tags))?.slug ?? null;
}

const TR: Record<string, string> = { ç: "c", ğ: "g", ı: "i", ö: "o", ş: "s", ü: "u", â: "a", î: "i", û: "u" };

export function slugify(s: string): string {
  return s.toLocaleLowerCase("tr").replace(/[çğıöşüâîû]/g, (c) => TR[c])
    .normalize("NFKD").replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
}

const clean = (s: string | undefined) => s?.trim() || null;

function addressOf(t: Record<string, string>): string | null {
  const street = [t["addr:street"], t["addr:housenumber"]].filter(Boolean).join(" ");
  const area = t["addr:district"] ?? t["addr:suburb"] ?? t["addr:neighbourhood"];
  return [street, area].filter(Boolean).join("، ") || clean(t["addr:full"]);
}

function phoneOf(t: Record<string, string>): string | null {
  // OSM allows several numbers separated by ";": keep the first.
  const p = (t.phone ?? t["contact:phone"])?.split(";")[0].trim();
  return p && /^\+?[\d\s()-]{7,20}$/.test(p) ? p : null;
}

export function toBranch(e: OsmElement): (OsmBranch & { brandTags: Record<string, string> }) | null {
  const t = e.tags ?? {};
  const lat = e.lat ?? e.center?.lat, lng = e.lon ?? e.center?.lon;
  const category = categoryOf(t);
  if (!t.brand || isBlockedBrand(t.brand) || lat == null || lng == null || !category) return null;
  if (t["disused:shop"] || t["disused:amenity"] || t.opening_hours === "closed") return null;
  return {
    ref: `${e.type}/${e.id}`,
    name: clean(t.branch) ?? clean(t.name),
    address: addressOf(t),
    phone: phoneOf(t),
    lat, lng, category,
    brandTags: t,
  };
}

const brandKey = (t: Record<string, string>) =>
  t["brand:wikidata"] ?? `name:${t.brand.trim().toLocaleLowerCase("tr")}`;

function mostCommon(xs: string[]): string {
  const n = new Map<string, number>();
  for (const x of xs) n.set(x, (n.get(x) ?? 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0][0];
}

/** Groups branches by chain. Only chains with at least `minBranches` places are kept. */
export function groupBrands(elements: OsmElement[], minBranches = 2): OsmBrand[] {
  const groups = new Map<string, (OsmBranch & { brandTags: Record<string, string> })[]>();
  for (const e of elements) {
    const b = toBranch(e);
    if (!b) continue;
    const k = brandKey(b.brandTags);
    groups.set(k, [...(groups.get(k) ?? []), b]);
  }
  const out: OsmBrand[] = [];
  for (const [key, list] of groups) {
    if (list.length < minBranches) continue;
    const tags = list.map((b) => b.brandTags);
    const pick = (k: string) => {
      const vals = tags.map((t) => t[k]?.trim()).filter((v): v is string => !!v);
      return vals.length ? mostCommon(vals) : null;
    };
    const name_tr = pick("brand")!;
    const slug = slugify(name_tr);
    if (!slug) continue;
    out.push({
      key, slug, name_tr,
      wikidata: key.startsWith("name:") ? null : key,
      name_ar: pick("brand:ar") ?? BRAND_NAMES_AR[slug] ?? null,
      name_en: pick("brand:en"),
      category: mostCommon(list.map((b) => b.category)),
      // OSM often repeats the brand as the place name: that says nothing about the branch.
      branches: list.map(({ brandTags, ...b }) => {
        const n = b.name?.toLocaleLowerCase("tr");
        const same = !!n && tags.some((t) => t.brand.trim().toLocaleLowerCase("tr") === n);
        void brandTags;
        return same ? { ...b, name: null } : b;
      }),
    });
  }
  // Two chains can share a slug ("Shell" with and without wikidata): keep slugs unique.
  const seen = new Map<string, number>();
  for (const b of out.sort((a, b) => b.branches.length - a.branches.length)) {
    const n = seen.get(b.slug) ?? 0;
    seen.set(b.slug, n + 1);
    if (n) b.slug = `${b.slug}-${n + 1}`;
  }
  return out;
}

/** Unbranded place types imported as one public collection each. */
const PUBLIC: { slug: string; name_tr: string; name_ar: string; name_en: string; category: string;
  match: (t: Record<string, string>) => boolean }[] = [
  { slug: "public-mosques", name_tr: "Cami", name_ar: "جامع", name_en: "Mosque", category: "mosque",
    match: (t) => t.amenity === "place_of_worship" && t.religion === "muslim" },
  { slug: "public-pharmacies", name_tr: "Eczane", name_ar: "صيدلية", name_en: "Pharmacy", category: "pharmacy",
    match: (t) => t.amenity === "pharmacy" },
];

/**
 * Mosques and pharmacies without a brand (branded ones belong to their chain in groupBrands).
 * The place's own name is the branch name; an Arabic name is shown first when OSM has one.
 */
export function groupPublicPlaces(elements: OsmElement[]): OsmBrand[] {
  return PUBLIC.map((p) => {
    const branches: OsmBranch[] = [];
    for (const e of elements) {
      const t = e.tags ?? {};
      const lat = e.lat ?? e.center?.lat, lng = e.lon ?? e.center?.lon;
      if (t.brand || !p.match(t) || lat == null || lng == null) continue;
      if (t["disused:amenity"] || t.opening_hours === "closed") continue;
      const name = clean(t.name), ar = clean(t["name:ar"]);
      branches.push({
        ref: `${e.type}/${e.id}`,
        name: ar && name && ar !== name ? `${ar} · ${name}` : ar ?? name,
        address: addressOf(t), phone: phoneOf(t), lat, lng, category: p.category,
      });
    }
    return { key: `public:${p.category}`, slug: p.slug, wikidata: null, name_tr: p.name_tr, name_ar: p.name_ar,
      name_en: p.name_en, category: p.category, branches, kind: "public" as const };
  }).filter((b) => b.branches.length > 0);
}
