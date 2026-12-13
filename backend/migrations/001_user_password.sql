ALTER TABLE "user" ADD COLUMN IF NOT EXISTS password_hash text;

CREATE UNIQUE INDEX IF NOT EXISTS user_normalized_email_idx
    ON "user" (lower(btrim(email)));
