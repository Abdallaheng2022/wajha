import { test } from "node:test";
import assert from "node:assert/strict";
import { mapHeaders, planImport, type Existing, type PlanContext } from "./branch-import.ts";

const A = "11111111-1111-4111-8111-111111111111", B = "22222222-2222-4222-8222-222222222222";
const br = (id: string, name: string): Existing =>
  ({ id, name, address: "Fatih", phone: "+90 212 000 00 00", whatsapp: null, status: "active", lat: 41.01, lng: 28.95 });
const ctx = (p: Partial<PlanContext> = {}): PlanContext => ({
  existing: new Map([[A, br(A, "Fatih")], [B, br(B, "Şişli")]]),
  canCreate: true, canEdit: () => true, allowStatus: true, ...p,
});

test("maps Arabic, Turkish and English headers", () => {
  const m = mapHeaders(["المعرف", "اسم الفرع", "Telefon", "Latitude", "خط الطول", "غير معروف"])!;
  assert.deepEqual([...m.values()], ["id", "name", "phone", "lat", "lng"]);
  assert.equal(mapHeaders(["foo", "bar"]), null);
});

test("creates, updates only changed fields, and detects unchanged rows", () => {
  const { rows, summary } = planImport([
    { name: "Kadıköy", lat: "40,99", lng: "29.03" },
    { id: A, name: "Fatih Merkez", phone: "+90 212 000 00 00" },
    { id: B, name: "Şişli", status: "ظاهر" },
  ], ctx());
  assert.deepEqual(summary, { create: 1, update: 1, unchanged: 1, error: 0 });
  assert.deepEqual(rows[0], { row: 2, action: "create", values: { name: "Kadıköy", lat: 40.99, lng: 29.03 } });
  assert.deepEqual(rows[1].action === "update" && rows[1].changes, { name: "Fatih Merkez" });
});

test("rejects bad rows with clear reasons", () => {
  const { rows, summary } = planImport([
    { name: "No coords" },
    { name: "Swapped", lat: "28.9", lng: "41.0" },
    { id: A, phone: "abc" },
    { id: "33333333-3333-4333-8333-333333333333", name: "x" },
    { id: B, status: "maybe" },
    { id: B, name: "dup" },
  ], ctx());
  assert.equal(summary.error, 6);
  assert.match((rows[1] as { errors: string[] }).errors[0], /خارج تركيا/);
});

test("managers cannot create, change status, or touch other branches", () => {
  const c = ctx({ canCreate: false, allowStatus: false, canEdit: (id) => id === A });
  const { rows } = planImport([{ name: "New", lat: "41", lng: "29" }, { id: A, status: "hidden" }, { id: B, name: "x" }], c);
  assert.deepEqual(rows.map((r) => r.action), ["error", "error", "error"]);
  // Re-uploading the same status (from their own template) is not a status change.
  assert.equal(planImport([{ id: A, status: "active", name: "Fatih 2" }], c).rows[0].action, "update");
  assert.match((rows[2] as { errors: string[] }).errors[0], /لا يوجد فرع/);
});
