-- Nominal invitations: opt-in per event, stable opaque token per guest group.
-- Existing events remain disabled; existing guests need no backfill.
ALTER TABLE events ADD COLUMN nominal_enabled INTEGER NOT NULL DEFAULT 0 CHECK (nominal_enabled IN (0, 1));
ALTER TABLE events ADD COLUMN nominal_invite_url TEXT;
ALTER TABLE events ADD COLUMN nominal_message_template TEXT;
ALTER TABLE guests ADD COLUMN nominal_token TEXT;
ALTER TABLE guests ADD COLUMN nominal_display_name TEXT;
ALTER TABLE guests ADD COLUMN nominal_copied_at TEXT;
ALTER TABLE guests ADD COLUMN nominal_whatsapp_opened_at TEXT;
ALTER TABLE guests ADD COLUMN nominal_accessed_at TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS idx_guests_nominal_token ON guests(nominal_token) WHERE nominal_token IS NOT NULL;
