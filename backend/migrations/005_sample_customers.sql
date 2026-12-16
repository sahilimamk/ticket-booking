ALTER TABLE "user" ADD COLUMN sample_slot smallint UNIQUE;

ALTER TABLE "user" ADD CONSTRAINT user_sample_customer_check CHECK (
    sample_slot IS NULL OR (sample_slot IN (1, 2) AND role = 'customer' AND password_hash IS NULL)
);

INSERT INTO "user" (name, email, sample_slot)
SELECT 'Sample Customer ' || slot, 'sample-customer-' || gen_random_uuid() || '@showline.test', slot
FROM (VALUES (1), (2)) AS sample(slot);
