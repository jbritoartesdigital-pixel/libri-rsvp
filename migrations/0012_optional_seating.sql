ALTER TABLE events ADD COLUMN seating_enabled INTEGER NOT NULL DEFAULT 0 CHECK (seating_enabled IN (0,1));
UPDATE events SET seating_enabled=1 WHERE EXISTS (SELECT 1 FROM rsvp_tables WHERE rsvp_tables.event_id=events.id);
