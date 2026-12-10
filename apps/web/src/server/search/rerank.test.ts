import { test } from "node:test";
import assert from "node:assert/strict";
import { rerankByDistance, tiersFrom } from "./rerank.ts";

const det = (w: number, t: number) => ({ words: { matchingWords: w }, typo: { typoCount: t } });

test("tiersFrom starts a new tier when words or typos change", () => {
  const r = tiersFrom([
    { id: "a", _rankingScoreDetails: det(2, 0) }, { id: "b", _rankingScoreDetails: det(2, 0) },
    { id: "c", _rankingScoreDetails: det(2, 1) }, { id: "d", _rankingScoreDetails: det(1, 0) },
  ]);
  assert.deepEqual(r.map((x) => x.tier), [0, 0, 1, 2]);
});

test("rerank sorts by exact distance inside a tier, never across tiers", () => {
  const ranked = [{ id: "far", tier: 0 }, { id: "near", tier: 0 }, { id: "closest-but-weaker", tier: 1 }];
  const rows = [
    { id: "closest-but-weaker", distance_m: 10 }, { id: "near", distance_m: 200 }, { id: "far", distance_m: 900 },
  ];
  assert.deepEqual(rerankByDistance(ranked, rows).map((r) => r.id), ["near", "far", "closest-but-weaker"]);
});

test("rerank keeps Meilisearch order without a location, and puts unknown distance last", () => {
  const ranked = [{ id: "a", tier: 0 }, { id: "b", tier: 0 }, { id: "c", tier: 0 }];
  assert.deepEqual(rerankByDistance(ranked, [{ id: "c", distance_m: null }, { id: "b", distance_m: null }, { id: "a", distance_m: null }]).map((r) => r.id), ["a", "b", "c"]);
  assert.deepEqual(rerankByDistance(ranked, [{ id: "a", distance_m: null }, { id: "b", distance_m: 5 }, { id: "c", distance_m: 3 }]).map((r) => r.id), ["c", "b", "a"]);
});
