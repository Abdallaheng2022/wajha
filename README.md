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

## بيانات أولية من OpenStreetMap

لكي يجد الزبون الفروع القريبة من اليوم الأول، نستورد فروع السلاسل في إسطنبول من OpenStreetMap
(عبر Overpass، بلا أي خدمة من Google):

```bash
psql "$DATABASE_URL" -f infra/db/006_osm_import.sql        # مرة واحدة
npm run import-osm --workspace @wajha/web -- --dry-run      # معاينة بلا حفظ
npm run import-osm --workspace @wajha/web                   # تنزيل وحفظ وإعادة فهرسة (~30 ث)
npm run import-osm --workspace @wajha/web -- --file osm.json --min 3
```

- السلسلة = فرعان أو أكثر (`--min`). تُعلَّم بـ `source='osm'` وتظهر «غير مؤكدة» و«الساعات غير معروفة».
- آمن عند التكرار (أسبوعياً مثلاً): العلامة المؤكدة (`verified_at`) أو المُدخلة يدوياً لا تُمسّ أبداً،
  والفرع الذي اختفى من OSM يُخفى ولا يُحذف.
- الأسماء العربية للسلاسل المشهورة في `server/osm/brand-names-ar.ts`.
- الترخيص ODbL: نسبة «© OpenStreetMap contributors» ظاهرة على البطاقة والخريطة. إن نُشرت القاعدة نفسها
  للعموم فجزء OSM منها يجب أن يُتاح بنفس الترخيص.

## المطالبة بالعلامة

1. صاحب العلامة يفتح بطاقة فرع غير مؤكد ← «طالِب بصفحتك» ← `/claim/<slug>` ويرسل بياناته.
2. الأدمن (`create-user ... --admin`) يراجع في `/admin/claims`، ويتحقق يدوياً (اتصال بالشركة)، ثم يوافق.
3. الموافقة تؤكد العلامة وتعطي رابط تفعيل لمرة واحدة (7 أيام) يرسله الأدمن بنفسه (لا خدمة بريد بعد).
4. صاحب العلامة يختار كلمة مرور، فيدخل مباشرة إلى لوحة علامته مالكاً.

```bash
psql "$DATABASE_URL" -f infra/db/008_brand_claims.sql   # مرة واحدة
```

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
