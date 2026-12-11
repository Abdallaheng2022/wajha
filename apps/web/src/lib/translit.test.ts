import { test } from "node:test";
import assert from "node:assert/strict";
import { arabicSkeleton, trToArabic } from "./translit.ts";

test("transliterates common Istanbul names close to how Arabic speakers write them", () => {
  assert.equal(trToArabic("Yenibosna"), "ينيبوسنا");
  assert.equal(trToArabic("Kadıköy"), "كاديكوي");
  assert.equal(trToArabic("Esenyurt"), "اسنيورت");
  assert.equal(trToArabic("Çobançeşme"), "تشوبانتشمه");
  assert.equal(trToArabic("Hürriyet"), "هوريت");
  assert.equal(trToArabic("Fevzi Çakmak"), "فزي تشاكماك");
});

test("spelling variants of one name share a consonant skeleton", () => {
  for (const v of ["حريات", "حرييت", "هوريت", "حرّيت"]) assert.equal(arabicSkeleton(v), "هرت");
  assert.equal(arabicSkeleton("ينيبوسنا"), arabicSkeleton("يني بوسنا"));
  assert.notEqual(arabicSkeleton("كاديكوي"), arabicSkeleton("اسنيورت"));
});
