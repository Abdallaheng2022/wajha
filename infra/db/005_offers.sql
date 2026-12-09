-- Offers managed from the brand dashboard.
ALTER TABLE offers ADD COLUMN IF NOT EXISTS description text;
ALTER TABLE offers ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE offers DROP CONSTRAINT IF EXISTS offers_period_chk;
ALTER TABLE offers ADD CONSTRAINT offers_period_chk CHECK (ends_at > starts_at);
CREATE INDEX IF NOT EXISTS offers_brand_period_idx ON offers (brand_id, ends_at DESC);
