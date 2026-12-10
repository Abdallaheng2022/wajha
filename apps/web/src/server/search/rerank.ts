/** One ranked hit: `tier` groups hits Meilisearch considers equally relevant (same words matched, same typos). */
export type RankedId = { id: string; tier: number };

type Details = { words?: { matchingWords: number }; typo?: { typoCount: number } };

/** Hits arrive sorted by words → typo → geo; a new tier starts whenever (words, typos) changes. */
export function tiersFrom(hits: { id: string; _rankingScoreDetails?: Details }[]): RankedId[] {
  let tier = 0, prev = "";
  return hits.map((h, i) => {
    const d = h._rankingScoreDetails;
    const key = `${d?.words?.matchingWords ?? ""}:${d?.typo?.typoCount ?? ""}`;
    if (i > 0 && key !== prev) tier++;
    prev = key;
    return { id: h.id, tier };
  });
}

/**
 * The cached order uses a point rounded to ~1 km. Within each relevance tier, re-sort by the
 * exact distance from the user's real point. Unknown distance goes last; ties keep Meilisearch's order.
 * Relevance always wins over distance: a better match is never pushed below a closer, weaker one.
 */
export function rerankByDistance<T extends { id: string; distance_m: number | null }>(
  ranked: RankedId[], rows: T[],
): T[] {
  const pos = new Map(ranked.map((r, i) => [r.id, { tier: r.tier, i }]));
  const d = (x: T) => x.distance_m ?? Infinity;
  return rows
    .filter((r) => pos.has(r.id))
    .sort((a, b) => {
      const pa = pos.get(a.id)!, pb = pos.get(b.id)!;
      return pa.tier - pb.tier || d(a) - d(b) || pa.i - pb.i;
    });
}
