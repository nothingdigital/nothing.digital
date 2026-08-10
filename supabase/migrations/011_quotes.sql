-- Quotes / proposals: pre-invoice PDFs that can be emailed and converted to invoices.

CREATE TABLE IF NOT EXISTS quotes (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  client_id uuid NOT NULL REFERENCES clients (id) ON DELETE CASCADE,
  number text NOT NULL UNIQUE,
  title text NOT NULL,
  amount_cents integer NOT NULL CHECK (amount_cents >= 0),
  currency text NOT NULL DEFAULT 'USD',
  status text NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'sent', 'accepted', 'expired', 'void')),
  issued_at timestamptz,
  expires_at timestamptz,
  accepted_at timestamptz,
  notes text,
  storage_path text,
  view_token text,
  sent_emailed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS quotes_client_id_idx ON quotes (client_id);
CREATE INDEX IF NOT EXISTS quotes_status_idx ON quotes (status);

CREATE UNIQUE INDEX IF NOT EXISTS quotes_view_token_uidx
  ON quotes (view_token)
  WHERE view_token IS NOT NULL;

ALTER TABLE quotes ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  CREATE POLICY quotes_no_public_select
    ON quotes FOR SELECT TO anon USING (false);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  CREATE POLICY quotes_service_all
    ON quotes FOR ALL TO service_role USING (true) WITH CHECK (true);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('quotes', 'quotes', false, 15728640, ARRAY['application/pdf'])
ON CONFLICT (id) DO NOTHING;
