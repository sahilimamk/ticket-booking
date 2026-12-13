ALTER TABLE event
  DROP CONSTRAINT event_category_check,
  ADD CONSTRAINT event_category_check
    CHECK (category IN ('concert', 'conference', 'sports', 'theatre', 'comedy'));
