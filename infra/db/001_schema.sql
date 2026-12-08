-- Wajha schema (plan §7). Brand data is kept separate from OSM data (ODbL §5).
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE categories (
  id        serial PRIMARY KEY,
  slug      text UNIQUE NOT NULL,
  name_ar   text NOT NULL,
  name_tr   text NOT NULL,
  name_en   text,
  synonyms  text[] NOT NULL DEFAULT '{}'
);

-- From OSM: admin_level 8 = ilçe, 10 = mahalle
CREATE TABLE areas (
  id        serial PRIMARY KEY,
  osm_id    bigint UNIQUE,
  level     text NOT NULL CHECK (level IN ('ilce','mahalle')),
  parent_id int REFERENCES areas(id),
  name      text NOT NULL,
  geom      geometry(MultiPolygon, 4326) NOT NULL
);
CREATE INDEX areas_geom_idx ON areas USING gist (geom);

CREATE TABLE brands (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug        text UNIQUE NOT NULL,
  name_ar     text,
  name_tr     text NOT NULL,
  name_en     text,
  logo_url    text,
  category_id int REFERENCES categories(id),
  plan        text NOT NULL DEFAULT 'free' CHECK (plan IN ('free','per_branch','chain')),
  verified_at timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE branches (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  brand_id    uuid NOT NULL REFERENCES brands(id) ON DELETE CASCADE,
  name        text,
  address     text,
  geom        geometry(Point, 4326) NOT NULL,
  mahalle_id  int REFERENCES areas(id),
  phone       text,
  whatsapp    text,
  status      text NOT NULL DEFAULT 'active' CHECK (status IN ('active','hidden','closed')),
  updated_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX branches_geom_idx ON branches USING gist (geom);
CREATE INDEX branches_brand_idx ON branches (brand_id);

-- weekday 0=Sunday..6; special_date overrides weekday (Ramadan, bayram).
-- close < open means past midnight. is_closed marks a closed day.
CREATE TABLE opening_hours (
  id           bigserial PRIMARY KEY,
  branch_id    uuid NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
  weekday      smallint CHECK (weekday BETWEEN 0 AND 6),
  special_date date,
  open         time,
  close        time,
  is_closed    boolean NOT NULL DEFAULT false,
  CHECK (weekday IS NOT NULL OR special_date IS NOT NULL)
);
CREATE INDEX opening_hours_branch_idx ON opening_hours (branch_id);

CREATE TABLE offers (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  brand_id    uuid NOT NULL REFERENCES brands(id) ON DELETE CASCADE,
  branch_ids  uuid[],               -- NULL = all branches
  title       text NOT NULL,
  starts_at   timestamptz NOT NULL,
  ends_at     timestamptz NOT NULL,
  qr_code     text UNIQUE
);

-- Anonymous: no user id, no IP (KVKK)
CREATE TABLE events (
  id          bigserial PRIMARY KEY,
  type        text NOT NULL CHECK (type IN ('search','view','call','directions','whatsapp')),
  branch_id   uuid REFERENCES branches(id) ON DELETE SET NULL,
  mahalle_id  int REFERENCES areas(id),
  query       text,
  ts          timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX events_ts_idx ON events (ts);
CREATE INDEX events_branch_idx ON events (branch_id, type);

CREATE TABLE users (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email         text UNIQUE NOT NULL,
  password_hash text NOT NULL,      -- Argon2id
  is_admin      boolean NOT NULL DEFAULT false,
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE memberships (
  user_id   uuid REFERENCES users(id) ON DELETE CASCADE,
  brand_id  uuid REFERENCES brands(id) ON DELETE CASCADE,
  role      text NOT NULL CHECK (role IN ('owner','branch_manager')),
  branch_ids uuid[],                -- limits branch_manager
  PRIMARY KEY (user_id, brand_id)
);

CREATE TABLE reports_flags (
  id          bigserial PRIMARY KEY,
  branch_id   uuid NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
  reason      text NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  resolved_by uuid REFERENCES users(id),
  resolved_at timestamptz
);

CREATE TABLE subscriptions (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  brand_id    uuid NOT NULL REFERENCES brands(id),
  plan        text NOT NULL,
  period      text NOT NULL CHECK (period IN ('monthly','yearly')),
  amount_try  numeric(12,2) NOT NULL,
  iyzico_ref  text,
  starts_at   timestamptz NOT NULL,
  ends_at     timestamptz NOT NULL
);

CREATE TABLE audit_log (
  id      bigserial PRIMARY KEY,
  actor   uuid,
  action  text NOT NULL,
  entity  text NOT NULL,
  before  jsonb,
  after   jsonb,
  ts      timestamptz NOT NULL DEFAULT now()
);

-- "Open now" in Istanbul local time; handles special dates and past-midnight hours.
CREATE OR REPLACE FUNCTION is_open_at(p_branch uuid, p_local timestamp)
RETURNS boolean LANGUAGE sql STABLE AS $$
  WITH d AS (SELECT p_local::date AS today, p_local::time AS t,
                    extract(dow FROM p_local)::int AS dow),
  -- rules for a given date: special_date wins over weekday
  rules AS (
    SELECT oh.*, x.day FROM d,
      LATERAL (VALUES (d.today), (d.today - 1)) x(day)
      JOIN opening_hours oh ON oh.branch_id = p_branch
       AND (oh.special_date = x.day
            OR (oh.special_date IS NULL AND oh.weekday = extract(dow FROM x.day)
                AND NOT EXISTS (SELECT 1 FROM opening_hours s
                                WHERE s.branch_id = p_branch AND s.special_date = x.day)))
  )
  SELECT EXISTS (
    SELECT 1 FROM rules r, d WHERE NOT r.is_closed AND (
      -- same-day window
      (r.day = d.today AND r.open <= r.close AND d.t >= r.open AND d.t < r.close)
      -- started today, runs past midnight
      OR (r.day = d.today AND r.open > r.close AND d.t >= r.open)
      -- started yesterday, still running after midnight
      OR (r.day = d.today - 1 AND r.open > r.close AND d.t < r.close)
    )
  );
$$;

CREATE OR REPLACE FUNCTION is_open_now(p_branch uuid)
RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT is_open_at(p_branch, (now() AT TIME ZONE 'Europe/Istanbul'));
$$;
