-- "Claim your brand": a brand owner asks to manage a brand seeded from OSM.
-- An admin checks the request by hand; approving it verifies the brand and issues a
-- one-time setup link (only its SHA-256 is stored) that the admin sends to the owner.
CREATE TABLE IF NOT EXISTS brand_claims (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  brand_id         uuid NOT NULL REFERENCES brands(id) ON DELETE CASCADE,
  name             text NOT NULL,
  email            text NOT NULL,
  phone            text NOT NULL,
  job_title        text NOT NULL,
  message          text,
  status           text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  created_at       timestamptz NOT NULL DEFAULT now(),
  reviewed_by      uuid REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at      timestamptz,
  setup_token_hash bytea UNIQUE,
  setup_expires_at timestamptz,
  setup_used_at    timestamptz
);
CREATE INDEX IF NOT EXISTS brand_claims_status_idx ON brand_claims (status, created_at DESC);
-- One open request per person and brand.
CREATE UNIQUE INDEX IF NOT EXISTS brand_claims_pending_uniq
  ON brand_claims (brand_id, lower(email)) WHERE status = 'pending';
