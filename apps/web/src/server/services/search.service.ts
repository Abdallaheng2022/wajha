import { normalize } from "@wajha/search-normalize";
import { cached, cacheVersion } from "@/lib/cache";
import { meiliSearch } from "@/lib/meili";
import {
  findBranchesByBrandsOrCategories, findBranchesByIds, findDictionarySources, type GeoFilter,
} from "@/server/repositories/search.repository";
import { rerankByDistance, type RankedId } from "@/server/search/rerank";
import { insertSearchEvent } from "@/server/repositories/events.repository";
import type { BranchHit } from "@/types/branch";
import type { PageMeta } from "@/types/api";

export type SearchInput = GeoFilter & { q: string; page: number; limit: number };

/** Meilisearch ranks; Postgres adds live fields. Paginates the ranked list (max 200). */
export async function searchBranches(input: SearchInput): Promise<{ items: BranchHit[]; meta: PageMeta }> {
  const all = await rankAll(input);
  const start = (input.page - 1) * input.limit;
  // Fire-and-forget: analytics must never slow down or break search.
  insertSearchEvent(input.q, input.lat, input.lng).catch(() => {});
  return {
    items: all.slice(start, start + input.limit),
    meta: { page: input.page, limit: input.limit, total: all.length },
  };
}

async function rankAll(input: SearchInput): Promise<BranchHit[]> {
  if (!normalize(input.q)) return [];
  let ranked: RankedId[];
  try {
    ranked = await rankedIds(input);
  } catch (e) {
    console.warn("meilisearch unavailable, falling back to postgres:", (e as Error).message);
    return fallbackSearch(input);
  }
  if (!ranked.length) return [];
  return rerankByDistance(ranked, await findBranchesByIds(ranked.map((r) => r.id), input));
}

/**
 * Only Meilisearch's ranking (ids) is cached, never live fields: "open now", minutes to close
 * and exact distance always come fresh from Postgres. The point is rounded to ~1 km so nearby
 * users share entries. Branch edits bump the "search" version, invalidating everything at once.
 */
async function rankedIds(input: SearchInput): Promise<RankedId[]> {
  const r = (x?: number) => (x == null ? "" : x.toFixed(2));
  const lat = input.lat == null ? undefined : Number(r(input.lat));
  const lng = input.lng == null ? undefined : Number(r(input.lng));
  const key = `search2:${await cacheVersion("search")}:${normalize(input.q)}:${r(lat)}:${r(lng)}`;
  return cached(key, 300, () => meiliSearch(input.q, lat, lng));
}

// ---- Fallback when Meilisearch is down: in-memory dictionary + Postgres KNN ----

type Dict = { brands: { id: string; terms: string[] }[]; categories: { id: number; terms: string[] }[]; at: number };
let dict: Dict | null = null;

async function loadDict(): Promise<Dict> {
  if (dict && Date.now() - dict.at < 60_000) return dict;
  const src = await findDictionarySources();
  const terms = (...xs: (string | null)[]) => xs.filter(Boolean).map((x) => normalize(x!));
  dict = {
    brands: src.brands.map((r) => ({ id: r.id, terms: terms(r.slug.replace(/-/g, " "), r.name_ar, r.name_tr, r.name_en) })),
    categories: src.categories.map((r) => ({ id: r.id, terms: terms(r.name_ar, r.name_tr, r.name_en, ...r.synonyms) })),
    at: Date.now(),
  };
  return dict;
}

// Levenshtein distance capped at `max` (early exit).
function within(a: string, b: string, max: number): boolean {
  if (Math.abs(a.length - b.length) > max) return false;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++)
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (Math.min(...cur) > max) return false;
    prev = cur;
  }
  return prev[b.length] <= max;
}

// Typo tolerance like Meilisearch: 1 edit for words of 5+ letters, 2 for 9+.
const typos = (w: string) => (w.length >= 9 ? 2 : w.length >= 5 ? 1 : 0);

const hit = (terms: string[], q: string) =>
  terms.some(
    (t) =>
      t.includes(q) ||
      (q.length >= 3 && q.includes(t)) ||
      q.split(" ").some((qw) => t.split(" ").some((tw) => typos(qw) > 0 && within(qw, tw, typos(qw)))),
  );

async function fallbackSearch(input: SearchInput): Promise<BranchHit[]> {
  const q = normalize(input.q);
  const d = await loadDict();
  const brandIds = d.brands.filter((b) => hit(b.terms, q)).map((b) => b.id);
  const catIds = d.categories.filter((c) => hit(c.terms, q)).map((c) => c.id);
  if (!brandIds.length && !catIds.length) return [];
  return findBranchesByBrandsOrCategories(brandIds, catIds, input);
}
