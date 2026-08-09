import type { QuoteStatus } from "@/lib/admin/client-ops";
import { renderInvoicePdf } from "@/lib/invoices/render-pdf";
import { ensurePdf } from "@/lib/pdf/ensure-pdf";
import { QUOTE_BUCKET } from "@/lib/pdf/storage";
import { getServiceRoleClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/supabase/database";

export type QuoteRow = Database["public"]["Tables"]["quotes"]["Row"];
export type ClientRow = Database["public"]["Tables"]["clients"]["Row"];

export type QuoteWithClient = QuoteRow & {
  clients: Pick<ClientRow, "id" | "name"> | null;
};

export async function listQuotes(filters?: {
  clientId?: string;
  status?: QuoteStatus;
}): Promise<{ rows: QuoteWithClient[]; error: string | null }> {
  const supabase = getServiceRoleClient();
  if (!supabase) return { rows: [], error: "Supabase is not configured." };

  let query = supabase
    .from("quotes")
    .select("*, clients(id, name)")
    .order("created_at", { ascending: false });

  if (filters?.clientId) {
    query = query.eq("client_id", filters.clientId);
  }
  if (filters?.status) {
    query = query.eq("status", filters.status);
  }

  const { data, error } = await query;
  if (error) return { rows: [], error: error.message };
  return { rows: (data as QuoteWithClient[]) ?? [], error: null };
}

export async function getQuote(
  id: string,
): Promise<{ row: QuoteRow | null; error: string | null }> {
  const supabase = getServiceRoleClient();
  if (!supabase) {
    return { row: null, error: "Supabase is not configured." };
  }

  const { data, error } = await supabase
    .from("quotes")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error) return { row: null, error: error.message };
  return { row: data, error: null };
}

export type CreateQuoteInput = {
  client_id: string;
  number: string;
  title: string;
  amount_cents: number;
  currency?: string;
  status: QuoteStatus;
  issued_at?: string | null;
  expires_at?: string | null;
  notes?: string | null;
};

export async function createQuote(
  input: CreateQuoteInput,
): Promise<{ row: QuoteRow | null; error: string | null }> {
  const supabase = getServiceRoleClient();
  if (!supabase) {
    return { row: null, error: "Supabase is not configured." };
  }

  const { data, error } = await supabase
    .from("quotes")
    .insert({
      client_id: input.client_id,
      number: input.number,
      title: input.title,
      amount_cents: input.amount_cents,
      currency: input.currency ?? "USD",
      status: input.status,
      issued_at: input.issued_at ?? null,
      expires_at: input.expires_at ?? null,
      notes: input.notes ?? null,
    })
    .select("*")
    .single();

  if (error) return { row: null, error: error.message };
  return { row: data, error: null };
}

export type UpdateQuoteInput = Omit<CreateQuoteInput, "client_id">;

export async function updateQuote(
  id: string,
  input: UpdateQuoteInput,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const supabase = getServiceRoleClient();
  if (!supabase) {
    return { ok: false, error: "Supabase is not configured." };
  }

  const { error } = await supabase
    .from("quotes")
    .update({
      number: input.number,
      title: input.title,
      amount_cents: input.amount_cents,
      currency: input.currency ?? "USD",
      status: input.status,
      issued_at: input.issued_at ?? null,
      expires_at: input.expires_at ?? null,
      notes: input.notes ?? null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);

  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export async function updateQuoteStatus(
  id: string,
  status: QuoteStatus,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const supabase = getServiceRoleClient();
  if (!supabase) {
    return { ok: false, error: "Supabase is not configured." };
  }

  const patch: Database["public"]["Tables"]["quotes"]["Update"] = {
    status,
    updated_at: new Date().toISOString(),
  };

  if (status === "accepted") {
    patch.accepted_at = new Date().toISOString();
  }

  const { error } = await supabase.from("quotes").update(patch).eq("id", id);
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export async function updateQuoteSentEmailedAt(
  id: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const supabase = getServiceRoleClient();
  if (!supabase) {
    return { ok: false, error: "Supabase is not configured." };
  }

  const { error } = await supabase
    .from("quotes")
    .update({
      sent_emailed_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);

  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export async function ensureQuotePdf(quoteId: string): Promise<
  | {
      ok: true;
      quote: QuoteRow;
      client: ClientRow;
      viewToken: string;
    }
  | { ok: false; error: string }
> {
  const result = await ensurePdf<QuoteRow>({
    table: "quotes",
    id: quoteId,
    bucket: QUOTE_BUCKET,
    clientId: (quote) => quote.client_id,
    render: async (quote, client) =>
      renderInvoicePdf({
        number: quote.number,
        title: quote.title,
        amount_cents: quote.amount_cents,
        currency: quote.currency,
        status: quote.status,
        issued_at: quote.issued_at,
        due_at: null,
        expires_at: quote.expires_at,
        notes: quote.notes,
        clientName: client.name,
        clientEmail: client.primary_email,
        clientCompany: client.company,
        kind: "quote",
      }),
  });

  if (!result.ok) return result;
  return {
    ok: true,
    quote: result.row,
    client: result.client,
    viewToken: result.viewToken,
  };
}
