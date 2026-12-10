import { test } from "node:test";
import assert from "node:assert/strict";
import { categoryOf, groupBrands, slugify, toBranch, type OsmElement } from "./osm-map.ts";

const node = (id: number, tags: Record<string, string>): OsmElement =>
  ({ type: "node", id, lat: 41.0 + id / 1000, lon: 28.9, tags });

test("maps OSM tags to categories, cuisine first, and skips unknown kinds", () => {
  assert.equal(categoryOf({ amenity: "fast_food", cuisine: "kebab;burger" }), "shawarma");
  assert.equal(categoryOf({ amenity: "fast_food", cuisine: "burger" }), "fast_food");
  assert.equal(categoryOf({ shop: "convenience" }), "supermarket");
  assert.equal(categoryOf({ amenity: "atm" }), null);
  assert.equal(categoryOf({ amenity: "parking" }), null);
});

test("slugify handles Turkish letters", () => {
  assert.equal(slugify("BİM"), "bim");
  assert.equal(slugify("Şok"), "sok");
  assert.equal(slugify("Türkiye İş Bankası"), "turkiye-is-bankasi");
  assert.equal(slugify("  ---  "), "");
});

test("builds a branch from a way center, with address and first phone", () => {
  const b = toBranch({ type: "way", id: 7, center: { lat: 41, lon: 29 }, tags: {
    brand: "Migros", shop: "supermarket", branch: "Kadıköy",
    "addr:street": "Moda Caddesi", "addr:housenumber": "12", "addr:district": "Kadıköy",
    phone: "+90 216 000 00 00; +90 216 111 11 11",
  } })!;
  assert.equal(b.ref, "way/7");
  assert.equal(b.name, "Kadıköy");
  assert.equal(b.address, "Moda Caddesi 12، Kadıköy");
  assert.equal(b.phone, "+90 216 000 00 00");
  assert.deepEqual([b.lat, b.lng], [41, 29]);
});

test("skips places without brand, position or category, and closed ones", () => {
  assert.equal(toBranch(node(1, { shop: "supermarket", name: "Bakkal" })), null);
  assert.equal(toBranch({ type: "node", id: 2, tags: { brand: "A101", shop: "supermarket" } }), null);
  assert.equal(toBranch(node(3, { brand: "X", amenity: "atm" })), null);
  assert.equal(toBranch(node(4, { brand: "A101", shop: "supermarket", opening_hours: "closed" })), null);
  assert.equal(toBranch(node(5, { brand: "A101", shop: "supermarket", phone: "call us" }))?.phone, null);
});

test("groups by wikidata, keeps chains only, and picks the common name and category", () => {
  const els = [
    node(1, { brand: "BİM", "brand:wikidata": "Q1", shop: "supermarket" }),
    node(2, { brand: "BIM", "brand:wikidata": "Q1", shop: "supermarket" }),
    node(3, { brand: "BİM", "brand:wikidata": "Q1", shop: "convenience", "brand:ar": "بيم" }),
    node(4, { brand: "Tek Dükkan", shop: "clothes" }),
    node(5, { brand: "Simit Sarayı", amenity: "cafe" }),
    node(6, { brand: "simit sarayı", shop: "bakery" }),
    node(7, { brand: "Simit Sarayı", amenity: "cafe" }),
  ];
  const g = groupBrands(els, 2);
  assert.equal(g.length, 2);
  const bim = g.find((b) => b.key === "Q1")!;
  assert.deepEqual([bim.name_tr, bim.slug, bim.wikidata, bim.name_ar, bim.category, bim.branches.length],
    ["BİM", "bim", "Q1", "بيم", "supermarket", 3]);
  const simit = g.find((b) => b.slug === "simit-sarayi")!;
  assert.equal(simit.name_ar, "سميت سراي");
  assert.equal(bim.branches[0].name, null); // no name, nothing to show // from the curated list
  assert.deepEqual([simit.wikidata, simit.category, simit.branches.length], [null, "cafe", 3]);
});

test("keeps slugs unique when two chains share a name", () => {
  const els = [
    node(1, { brand: "Shell", "brand:wikidata": "Q1", amenity: "fuel" }),
    node(2, { brand: "Shell", "brand:wikidata": "Q1", amenity: "fuel" }),
    node(3, { brand: "Shell", "brand:wikidata": "Q1", amenity: "fuel" }),
    node(4, { brand: "Shell", amenity: "fuel" }),
    node(5, { brand: "Shell", amenity: "fuel" }),
  ];
  assert.deepEqual(groupBrands(els).map((b) => b.slug), ["shell", "shell-2"]);
});

test("never imports blocked brands, in any format", () => {
  const els = [1, 2, 3].map((i) => node(i, { brand: i === 3 ? "Carrefour Express" : "CarrefourSA", shop: "supermarket" }));
  assert.deepEqual(groupBrands(els, 1), []);
});

test("groupPublicPlaces: unbranded mosques and pharmacies, Arabic name first", async () => {
  const { groupPublicPlaces } = await import("./osm-map.ts");
  const el = (id: number, tags: Record<string, string>): OsmElement => ({ type: "node", id, lat: 41, lon: 29, tags });
  const out = groupPublicPlaces([
    el(1, { amenity: "place_of_worship", religion: "muslim", name: "Süleymaniye Camii", "name:ar": "جامع السليمانية" }),
    el(2, { amenity: "place_of_worship", religion: "christian", name: "Kilise" }),
    el(3, { amenity: "pharmacy", name: "Şifa Eczanesi" }),
    el(4, { amenity: "pharmacy", brand: "Chain", name: "Chain" }),
    el(5, { amenity: "place_of_worship", religion: "muslim" }),
  ]);
  assert.deepEqual(out.map((b) => [b.slug, b.kind, b.branches.length]), [["public-mosques", "public", 2], ["public-pharmacies", "public", 1]]);
  assert.equal(out[0].branches[0].name, "جامع السليمانية · Süleymaniye Camii");
  assert.equal(out[0].branches[1].name, null);
  assert.equal(out[1].branches[0].ref, "node/3");
});
