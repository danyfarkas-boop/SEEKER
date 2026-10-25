CREATE TABLE IF NOT EXISTS beta_session_state (
  id smallint PRIMARY KEY CHECK (id = 1),
  epoch bigint NOT NULL
);

INSERT INTO beta_session_state (id, epoch)
VALUES (1, 1)
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS beta_session_revocations (
  nonce text PRIMARY KEY,
  epoch bigint NOT NULL,
  expires_at bigint NOT NULL
);

ALTER TABLE beta_session_revocations
  ADD COLUMN IF NOT EXISTS epoch bigint NOT NULL DEFAULT 1;

CREATE INDEX IF NOT EXISTS beta_session_revocations_expiry_idx
  ON beta_session_revocations (expires_at);
