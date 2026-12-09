# Wajha · وِجهة

كل فروع العلامة في حيّك، على خريطة واحدة — بلا خدمات Google.

## البنية

```
wajha/
├── docker-compose.yml          PostGIS · Meilisearch · Valkey · Nginx (PMTiles)
├── infra/db/                   المخطط (001) وبيانات تجريبية (002) — تُحمَّل تلقائياً أول تشغيل
├── packages/search-normalize/  تطبيع النص العربي/التركي للبحث (§8)
├── apps/web/                   Next.js 16: الواجهة + API (بحث، فرع، أحداث مجهولة)
└── maps-data/                  turkey.pmtiles (غير محفوظ في git)
```

## التشغيل

```bash
cp .env.example .env
docker compose up -d                 # قاعدة البيانات على المنفذ 5442
npm install
npm test --workspace @wajha/search-normalize
npm run reindex --workspace @wajha/web   # بناء فهرس Meilisearch من القاعدة
npm run dev --workspace @wajha/web       # http://localhost:3000
```

## تجهيز الخرائط (مرة واحدة)

```bash
cd maps-data
wget https://download.geofabrik.de/europe/turkey-latest.osm.pbf
wget https://github.com/onthegomap/planetiler/releases/latest/download/planetiler.jar
java -Xmx8g -jar planetiler.jar --osm-path=turkey-latest.osm.pbf --output=turkey.pmtiles
# تُخدَم على http://localhost:8080/turkey.pmtiles
```

يجب أن تظهر نسبة «© OpenStreetMap contributors» على كل خريطة (ODbL).

## خارطة الطريق

- [x] المرحلة 1: المخطط، PostGIS، `is_open_now` بتوقيت إسطنبول، تطبيع البحث
- [x] تطبيق Next.js + MapLibre: بحث، تجميع الدبابيس، مفتوح/مغلق، «يغلق بعد X دقيقة»، اتصال/واتساب/اتجاهات
- [x] `/api/v1/search` (Meilisearch + fallback على Postgres، مع page/limit)، `/api/v1/branches/:id`، `/api/v1/events` — شكل رد موحّد (انظر CLAUDE.md)
- [x] البحث عبر Meilisearch (مرادفات من جدول الفئات، تحمّل أخطاء، ترتيب بالصلة ثم المسافة) مع رجوع تلقائي إلى Postgres
- [ ] صفحة الفرع المستقلة + SEO للأحياء
- [ ] Photon (عنوان ↔ إحداثيات)
- [x] لوحة العلامة: تسجيل الدخول (Argon2id + جلسات في القاعدة)، صلاحيات owner/branch_manager، تعديل الفرع مع سجل تدقيق — `/login` و`/dashboard`
- [x] Valkey: كاش لترتيب البحث (5 دقائق)، محدِّد محاولات الدخول، طابور خلفي لمزامنة الفهرس (`npm run worker`)
- [x] لوحة العلامة: استيراد الفروع من Excel (قالب → معاينة → حفظ دفعة واحدة)
- [x] لوحة العلامة: ساعات العمل (فترات متعددة، بعد منتصف الليل، أيام خاصة، نسخ لفروع أخرى)
- [x] لوحة العلامة: العروض (مجدولة/سارية/منتهية، لكل الفروع أو لفروع محددة) وتظهر على بطاقة الفرع في البحث
- [ ] لوحة العلامة: تعديل جماعي
