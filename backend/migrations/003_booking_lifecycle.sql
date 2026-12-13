ALTER TABLE bookings
  ADD COLUMN status text NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'cancelled')),
  ADD COLUMN cancelled_at timestamptz,
  ADD COLUMN unit_price_minor integer CHECK (unit_price_minor >= 0),
  ADD COLUMN total_minor bigint CHECK (total_minor >= 0),
  ADD CHECK ((status = 'cancelled') = (cancelled_at IS NOT NULL)),
  ADD CHECK ((unit_price_minor IS NULL AND total_minor IS NULL) OR
             (unit_price_minor IS NOT NULL AND total_minor IS NOT NULL AND
              total_minor = unit_price_minor::bigint * ticket_count));

-- Older bookings did not store a price. Keep their original records with unknown totals.
