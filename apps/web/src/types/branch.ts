export type Lang = "ar" | "tr" | "en";

export type BranchHit = {
  id: string;
  name: string | null;
  address: string | null;
  lng: number;
  lat: number;
  phone: string | null;
  whatsapp: string | null;
  brand_slug: string;
  brand_name: string;
  verified: boolean;
  /** False when nobody entered opening hours yet (common for OSM data): open/closed is unknown. */
  has_hours: boolean;
  /** Seeded from OpenStreetMap and not yet confirmed by the brand. Needs © OSM attribution. */
  from_osm: boolean;
  /** A public place (mosque, pharmacy): `name` is the place, `brand_name` its type; not claimable. */
  is_public: boolean;
  open_now: boolean;
  minutes_to_close: number | null;
  distance_m: number | null;
  /** Title of an offer running now at this branch (soonest to end), if any. */
  offer: string | null;
};

export type OpeningHour = {
  weekday: number | null;
  special_date: string | null;
  open: string | null;
  close: string | null;
  is_closed: boolean;
};

export type BranchDetails = Omit<BranchHit, "brand_name" | "distance_m"> & {
  updated_at: string;
  name_ar: string | null;
  name_tr: string;
  name_en: string | null;
  logo_url: string | null;
  hours: OpeningHour[];
  offers: { id: string; title: string; ends_at: string }[];
};

export type EventType = "view" | "call" | "directions" | "whatsapp";
