-- Seed branches of known chains from OpenStreetMap (ODbL).
-- Rows from OSM are marked source='osm' so we can attribute them, refresh them,
-- and never overwrite what a brand has entered or claimed (verified_at).

ALTER TABLE brands
  ADD COLUMN IF NOT EXISTS source   text NOT NULL DEFAULT 'manual' CHECK (source IN ('manual','osm')),
  ADD COLUMN IF NOT EXISTS wikidata text UNIQUE;          -- OSM brand:wikidata, the stable chain key

ALTER TABLE branches
  ADD COLUMN IF NOT EXISTS source  text NOT NULL DEFAULT 'manual' CHECK (source IN ('manual','osm')),
  ADD COLUMN IF NOT EXISTS osm_ref text UNIQUE;           -- "node/123", "way/456"

INSERT INTO categories (slug, name_ar, name_tr, name_en, synonyms) VALUES
 ('supermarket', 'سوبرماركت', 'Market', 'Supermarket', ARRAY['سوبرماركت','سوبر ماركت','ماركت','بقالة','market','süpermarket','supermarket','bakkal']),
 ('bank',        'بنك',       'Banka', 'Bank', ARRAY['بنك','مصرف','بنوك','banka','bank']),
 ('cafe',        'مقهى',      'Kafe', 'Cafe', ARRAY['مقهى','كافيه','كافي','قهوة','kafe','kahve','cafe','coffee']),
 ('fast_food',   'وجبات سريعة','Fast food', 'Fast food', ARRAY['وجبات سريعة','برغر','برجر','هامبرغر','fast food','burger','hamburger']),
 ('restaurant',  'مطعم',      'Restoran', 'Restaurant', ARRAY['مطعم','مطاعم','restoran','lokanta','restaurant']),
 ('bakery',      'مخبز',      'Fırın', 'Bakery', ARRAY['مخبز','فرن','حلويات','fırın','pastane','bakery']),
 ('fuel',        'محطة وقود', 'Benzin istasyonu', 'Fuel', ARRAY['محطة وقود','بنزين','محطة بنزين','benzinlik','akaryakıt','fuel']),
 ('mobile',      'اتصالات وجوالات', 'Telefon', 'Mobile phones', ARRAY['اتصالات','جوال','موبايل','خط','telefon','gsm','mobile']),
 ('clothes',     'ملابس',     'Giyim', 'Clothes', ARRAY['ملابس','أحذية','حذاء','giyim','ayakkabı','clothes','shoes']),
 ('electronics', 'إلكترونيات','Elektronik', 'Electronics', ARRAY['إلكترونيات','الكترونيات','أجهزة','elektronik','electronics']),
 ('cosmetics',   'مستحضرات تجميل','Kozmetik', 'Cosmetics', ARRAY['مستحضرات تجميل','تجميل','عطور','kozmetik','parfüm','cosmetics']),
 ('post',        'بريد',      'PTT', 'Post office', ARRAY['بريد','البريد','ptt','postane','post'])
ON CONFLICT (slug) DO NOTHING;
