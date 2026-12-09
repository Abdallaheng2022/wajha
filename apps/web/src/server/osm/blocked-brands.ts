// Chains we do not list (boycott: official BDS targets). Matched on the OSM brand name,
// so new formats ("Carrefour Express", "CarrefourSA") are caught too.
// Already imported brands are marked brands.blocked (see infra/db/007_blocked_brands.sql).
export const BLOCKED_BRANDS: RegExp[] = [/^carrefour/i, /^puma$/i, /^siemens$/i];

export const isBlockedBrand = (name: string) => BLOCKED_BRANDS.some((r) => r.test(name.trim()));
