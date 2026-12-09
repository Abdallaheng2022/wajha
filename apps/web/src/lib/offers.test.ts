import { test } from "node:test";
import assert from "node:assert/strict";
import { offerState, validateOffer } from "./offers.ts";

const now = new Date("2026-12-09T12:00:00+03:00");
const base = { title: "خصم 20٪ على الشاورما", description: null, starts_at: "2026-12-09T10:00:00+03:00", ends_at: "2026-12-20T23:59:00+03:00", branch_ids: null };

test("derives scheduled / active / ended", () => {
  assert.equal(offerState(base, now), "active");
  assert.equal(offerState({ ...base, starts_at: "2026-12-10T00:00:00+03:00" }, now), "scheduled");
  assert.equal(offerState({ ...base, ends_at: "2026-12-09T11:59:00+03:00" }, now), "ended");
});

test("accepts a valid offer", () => {
  assert.deepEqual(validateOffer(base, { isNew: true, now }), []);
});

test("rejects bad titles, periods and empty branch lists", () => {
  const e = (p: Partial<typeof base> | Record<string, unknown>, isNew = true) => validateOffer({ ...base, ...p } as typeof base, { isNew, now });
  assert.match(e({ title: "ab" })[0], /قصير/);
  assert.match(e({ ends_at: base.starts_at })[0], /بعد البداية/);
  assert.match(e({ ends_at: "2027-06-01T00:00:00+03:00" })[0], /أطول من 92/);
  assert.match(e({ starts_at: "2026-12-01T00:00:00+03:00", ends_at: "2026-12-05T00:00:00+03:00" })[0], /مضى/);
  assert.deepEqual(e({ starts_at: "2026-12-01T00:00:00+03:00", ends_at: "2026-12-05T00:00:00+03:00" }, false), []); // editing an ended offer is fine
  assert.match(e({ branch_ids: [] })[0], /فرعاً واحداً/);
  assert.match(e({ starts_at: "bad" })[0], /حدّد/);
});
