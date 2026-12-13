ALTER TABLE event
  ADD COLUMN code text,
  ADD COLUMN venue text NOT NULL DEFAULT 'Unspecified',
  ADD COLUMN category text NOT NULL DEFAULT 'concert'
    CHECK (category IN ('concert', 'conference', 'sports', 'theatre')),
  ADD COLUMN price_minor integer NOT NULL DEFAULT 0 CHECK (price_minor >= 0),
  ADD COLUMN seats_available integer,
  ADD COLUMN deleted_at timestamptz;

ALTER TABLE event DROP CONSTRAINT event_capacity_check;
ALTER TABLE event ADD CHECK (capacity >= 0);

-- Preserve existing events and bookings when upgrading the original schema.
WITH booked AS (
  SELECT event_id, SUM(ticket_count) AS tickets FROM bookings GROUP BY event_id
)
UPDATE event
SET capacity = GREATEST(capacity, booked.tickets),
    seats_available = GREATEST(capacity - booked.tickets, 0)
FROM booked WHERE event.id = booked.event_id;

UPDATE event SET code = 'EVENT-' || id, seats_available = COALESCE(seats_available, capacity);
ALTER TABLE event
  ALTER COLUMN code SET NOT NULL,
  ALTER COLUMN seats_available SET NOT NULL,
  ADD CONSTRAINT event_code_unique UNIQUE (code),
  ADD CHECK (code = upper(btrim(code)) AND code <> ''),
  ADD CHECK (seats_available >= 0 AND seats_available <= capacity);
CREATE INDEX event_upcoming_idx ON event (starts_at) WHERE deleted_at IS NULL;
