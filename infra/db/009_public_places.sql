-- Public places (mosques, pharmacies) imported from OSM. They have no brand, so each type is one
-- "public" collection in brands; every place is a branch under it. Public collections cannot be claimed.
ALTER TABLE brands ADD COLUMN IF NOT EXISTS kind text NOT NULL DEFAULT 'brand'
  CHECK (kind IN ('brand', 'public'));

INSERT INTO categories (slug, name_ar, name_tr, name_en, synonyms) VALUES
 ('mosque', 'جامع', 'Cami', 'Mosque',
  ARRAY['جامع','جوامع','مسجد','مساجد','مصلى','صلاة','cami','camii','camisi','mescit','mosque'])
ON CONFLICT (slug) DO NOTHING;

UPDATE categories SET synonyms = ARRAY['صيدلية','صيدليه','صيدليات','دواء','eczane','eczanesi','pharmacy']
WHERE slug = 'pharmacy';
