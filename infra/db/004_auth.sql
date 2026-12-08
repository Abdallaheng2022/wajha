-- Server-side sessions: the cookie holds a random token; only its SHA-256 hash is stored,
-- so a database leak does not leak usable sessions. Deleting a row logs the user out immediately.
CREATE TABLE IF NOT EXISTS sessions (
  token_hash  bytea PRIMARY KEY,
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at  timestamptz NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sessions_user_idx ON sessions (user_id);
CREATE INDEX IF NOT EXISTS sessions_expires_idx ON sessions (expires_at);

CREATE INDEX IF NOT EXISTS audit_log_entity_idx ON audit_log (entity, ts DESC);
