-- Neighbourhood / district names for "go to my area" search (from Overture divisions; see infra/areas/).
-- Separate from `areas` (OSM polygons, unused for search). Point only: we just move the map there.
CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE TABLE localities (
  id        serial PRIMARY KEY,
  name      text NOT NULL,              -- Turkish (official)
  name_ar   text,                       -- Arabic from Overture, when it has one
  kind      text NOT NULL CHECK (kind IN ('county','locality','macrohood','neighborhood','microhood')),
  district  text,
  lat       double precision NOT NULL,
  lng       double precision NOT NULL,
  -- normalized keys, spaces removed ("يني بوسنا" = "ينيبوسنا"), one per word: tr, ar, transliterated ar
  keys      text NOT NULL
);
CREATE INDEX localities_keys_trgm ON localities USING gin (keys gin_trgm_ops);
