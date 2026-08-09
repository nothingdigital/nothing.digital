"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requireAdmin } from "@/lib/admin/auth";
import {
  createQuote,
  ensureQuotePdf,
  getQuote,
  updateQuote,
  updateQuoteSentEmailedAt,
  updateQuoteStatus,
} from "@/lib/admin/quotes-queries";
import {
  createInvoice,
  nextInvoiceNumber,
} from "@/lib/admin/client-ops-queries";
import { isQuoteStatus } from "@/lib/admin/client-ops";
import { env } from "@/lib/env";
import { sendQuoteSentEmail } from "@/lib/quotes/send-quote-email";

function formString(formData: FormData, key: string): string {
  return String(formData.get(key) ?? "").trim();
}

function formOptional(formData: FormData, key: string): string | null {
  const value = formString(formData, key);
  return value.length > 0 ? value : null;
}

function dollarsToCents(raw: string): number | null {
  const cleaned = raw.replace(/[$,]/g, "").trim();
  if (!cleaned) return null;
  const dollars = Number.parseFloat(cleaned);
  if (!Number.isFinite(dollars) || dollars < 0) return null;
  return Math.round(dollars * 100);
}

function dateOrNull(raw: string | null): string | null {
  if (!raw) return null;
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}

function parseQuoteForm(formData: FormData) {
  const client_id = formString(formData, "client_id");
  const number = formString(formData, "number");
  const title = formString(formData, "title");
  const status = formString(formData, "status");
  const amount_cents = dollarsToCents(formString(formData, "amount"));

  if (amount_cents === null) {
    throw new Error("Invalid amount.");
  }
  if (!isQuoteStatus(status)) {
    throw new Error("Invalid quote status.");
  }

  return {
    client_id,
    number,
    title,
    status,
    amount_cents,
    currency: formOptional(formData, "currency") ?? "USD",
    issued_at: dateOrNull(formOptional(formData, "issued_at")),
    expires_at: dateOrNull(formOptional(formData, "expires_at")),
    notes: formOptional(formData, "notes"),
  };
}

export async function createQuoteAction(formData: FormData): Promise<void> {
  await requireAdmin();

  const parsed = parseQuoteForm(formData);
  if (!parsed.client_id || !parsed.number || !parsed.title) {
    throw new Error("Client, number, and title required.");
  }

  const result = await createQuote(parsed);

  if (result.error || !result.row) {
    throw new Error(result.error ?? "Create failed.");
  }

  revalidatePath("/admin/quotes");
  redirect(`/admin/quotes/${result.row.id}/edit`);
}

export async function updateQuoteAction(formData: FormData): Promise<void> {
  await requireAdmin();

  const id = formString(formData, "id");
  const parsed = parseQuoteForm(formData);
  if (!id || !parsed.client_id || !parsed.number || !parsed.title) {
    throw new Error("Quote, client, number, and title required.");
  }

  const { client_id: _clientId, ...fields } = parsed;
  const result = await updateQuote(id, fields);

  if (!result.ok) {
    throw new Error(result.error);
  }

  revalidatePath("/admin/quotes");
  revalidatePath(`/admin/quotes/${id}/edit`);
  revalidatePath(`/admin/clients/${parsed.client_id}`);
  redirect(`/admin/quotes/${id}/edit`);
}

export async function generateQuotePdfAction(
  quoteId: string,
  clientId: string,
): Promise<void> {
  await requireAdmin();

  const generated = await ensureQuotePdf(quoteId);
  if (!generated.ok) {
    throw new Error(generated.error);
  }

  revalidatePath("/admin/quotes");
  revalidatePath(`/admin/quotes/${quoteId}/edit`);
  revalidatePath(`/admin/clients/${clientId}`);
}

export async function sendQuoteEmailAction(
  quoteId: string,
  clientId: string,
): Promise<void> {
  await requireAdmin();

  const generated = await ensureQuotePdf(quoteId);
  if (!generated.ok) {
    throw new Error(generated.error);
  }

  const siteUrl =
    env.public.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ??
    "https://nothing.digital";
  const viewUrl = `${siteUrl}/v/${generated.viewToken}`;

  const sent = await sendQuoteSentEmail({
    to: generated.client.primary_email,
    clientName: generated.client.name,
    number: generated.quote.number,
    title: generated.quote.title,
    amount_cents: generated.quote.amount_cents,
    currency: generated.quote.currency,
    expires_at: generated.quote.expires_at,
    viewUrl,
  });

  if (!sent.ok) {
    throw new Error(sent.error);
  }

  const stamped = await updateQuoteSentEmailedAt(quoteId);
  revalidatePath("/admin/quotes");
  revalidatePath(`/admin/quotes/${quoteId}/edit`);
  revalidatePath(`/admin/clients/${clientId}`);

  if (!stamped.ok) {
    console.warn(
      "[sendQuoteEmailAction] email sent but stamp failed:",
      stamped.error,
    );
  }
}

export async function updateQuoteStatusAction(
  id: string,
  status: string,
  clientId?: string,
) {
  await requireAdmin();

  if (!isQuoteStatus(status)) {
    return { ok: false as const, error: "Invalid status." };
  }

  const existing = await getQuote(id);
  if (existing.error || !existing.row) {
    return { ok: false as const, error: existing.error ?? "Not found." };
  }

  const result = await updateQuoteStatus(id, status);
  if (!result.ok) return result;

  revalidatePath("/admin/quotes");
  if (clientId) revalidatePath(`/admin/clients/${clientId}`);
  return result;
}

export async function markQuoteAcceptedAction(
  quoteId: string,
  clientId: string,
): Promise<void> {
  await requireAdmin();

  const result = await updateQuoteStatusAction(quoteId, "accepted", clientId);
  if (!result.ok) {
    throw new Error(result.error);
  }

  revalidatePath("/admin/quotes");
  revalidatePath(`/admin/quotes/${quoteId}/edit`);
}

export async function convertQuoteToInvoiceAction(
  quoteId: string,
  clientId: string,
): Promise<void> {
  await requireAdmin();

  const existing = await getQuote(quoteId);
  if (existing.error || !existing.row) {
    throw new Error(existing.error ?? "Quote not found.");
  }
  const quote = existing.row;

  const { number, error } = await nextInvoiceNumber();
  if (error) {
    throw new Error(error);
  }

  const due = quote.expires_at
    ? quote.expires_at
    : new Date(Date.now() + 15 * 24 * 60 * 60 * 1000).toISOString();

  const invoice = await createInvoice({
    client_id: clientId,
    number,
    title: quote.title,
    amount_cents: quote.amount_cents,
    currency: quote.currency,
    status: "draft",
    issued_at: new Date().toISOString(),
    due_at: due,
    notes: quote.notes,
  });

  if (invoice.error || !invoice.row) {
    throw new Error(invoice.error ?? "Invoice creation failed.");
  }

  // ponytail: leave quote status as accepted; do not auto-void so the audit trail is clear.
  revalidatePath("/admin/quotes");
  revalidatePath(`/admin/clients/${clientId}`);
  redirect(`/admin/clients/${clientId}/invoices/${invoice.row.id}/edit`);
}
