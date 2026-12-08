-- Dev seed: test data only, not real brands.
INSERT INTO categories (slug, name_ar, name_tr, name_en, synonyms) VALUES
 ('shawarma', 'شاورما', 'Döner', 'Shawarma', ARRAY['شاورما','شورما','şavurma','shawarma','döner','doner','tavuk döner']),
 ('kunafa',   'كنافة', 'Künefe', 'Kunafa', ARRAY['كنافة','كنافه','künefe','kunefe','knafeh','kunafa']),
 ('pharmacy', 'صيدلية', 'Eczane', 'Pharmacy', ARRAY['صيدلية','صيدليه','eczane','pharmacy']),
 ('falafel',  'فلافل', 'Falafel', 'Falafel', ARRAY['فلافل','فلافيل','falafel','felafel']);

WITH b AS (
  INSERT INTO brands (slug, name_ar, name_tr, name_en, category_id, verified_at)
  VALUES ('test-shawarma', 'شاورما التجربة', 'Test Döner', 'Test Shawarma',
          (SELECT id FROM categories WHERE slug='shawarma'), now())
  RETURNING id
), br AS (
  INSERT INTO branches (brand_id, name, address, geom, phone)
  SELECT b.id, v.name, v.addr, ST_SetSRID(ST_MakePoint(v.lng, v.lat), 4326), '+90 212 000 00 00'
  FROM b, (VALUES
    ('Fatih',     'Fatih, İstanbul',     28.9497, 41.0186),
    ('Esenyurt',  'Esenyurt, İstanbul',  28.6725, 41.0343),
    ('Bağcılar',  'Bağcılar, İstanbul',  28.8570, 41.0390)
  ) v(name, addr, lng, lat)
  RETURNING id
)
INSERT INTO opening_hours (branch_id, weekday, open, close)
SELECT br.id, d, '10:00', '02:00' FROM br, generate_series(0,6) d;
