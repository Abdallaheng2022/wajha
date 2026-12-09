-- Brands we choose not to list (boycott: official BDS targets). Hidden from search and the
-- index, and the OSM import never re-adds them. Rows are kept so the choice is permanent.
ALTER TABLE brands ADD COLUMN IF NOT EXISTS blocked boolean NOT NULL DEFAULT false;

UPDATE brands SET blocked = true
WHERE name_tr ~* '^carrefour' OR name_tr ~* '^puma$' OR name_tr ~* '^siemens$';
