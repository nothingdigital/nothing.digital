-- Outbound campaign lifecycle tracking (manual status only; no Instantly API yet).
ALTER TABLE lead_candidates
  ADD COLUMN IF NOT EXISTS exported_at timestamptz,
  ADD COLUMN IF NOT EXISTS sent_at timestamptz,
  ADD COLUMN IF NOT EXISTS replied_at timestamptz;

COMMENT ON COLUMN lead_candidates.exported_at IS
  'Timestamp when the lead was included in an Instantly CSV export.';
COMMENT ON COLUMN lead_candidates.sent_at IS
  'Timestamp when the lead email was marked as sent (manual HITL).';
COMMENT ON COLUMN lead_candidates.replied_at IS
  'Timestamp when the lead was marked as replied (manual HITL).';
