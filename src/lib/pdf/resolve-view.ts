import type { InvoiceRow, ClientRow } from "@/lib/admin/client-ops-queries";
import { renderInvoicePdf } from "@/lib/invoices/render-pdf";
import { ensurePdf } from "@/lib/pdf/ensure-pdf";
import {
  DOCUMENT_BUCKET,
  INVOICE_BUCKET,
  QUOTE_BUCKET,
  downloadPrivatePdf,
} from "@/lib/pdf/storage";
import { getServiceRoleClient } from "@/lib/supabase/server";

export type ViewableDoc = {
  title: string;
  bucket: string;
  storagePath: string | null;
  downloadName: string;
  externalUrl: string | null;
};

export async function resolveViewToken(
  token: string,
): Promise<{ doc: ViewableDoc | null; error: string | null }> {
  const supabase = getServiceRoleClient();
  if (!supabase) {
    return { doc: null, error: "Supabase is not configured." };
  }

  const { data: invoice, error: invoiceError } = await supabase
    .from("invoices")
    .select("number, title, storage_path, external_url")
    .eq("view_token", token)
    .maybeSingle();

  if (invoiceError) return { doc: null, error: invoiceError.message };

  if (invoice?.storage_path || invoice?.external_url) {
    return {
      doc: {
        title: `Invoice ${invoice.number}`,
        bucket: INVOICE_BUCKET,
        storagePath: invoice.storage_path,
        downloadName: `${invoice.number}.pdf`,
        externalUrl: invoice.external_url,
      },
      error: null,
    };
  }

  const { data: quote, error: quoteError } = await supabase
    .from("quotes")
    .select("number, title, storage_path")
    .eq("view_token", token)
    .maybeSingle();

  if (quoteError) return { doc: null, error: quoteError.message };

  if (quote?.storage_path) {
    return {
      doc: {
        title: `Quote ${quote.number}`,
        bucket: QUOTE_BUCKET,
        storagePath: quote.storage_path,
        downloadName: `${quote.number}.pdf`,
        externalUrl: null,
      },
      error: null,
    };
  }

  const { data: document, error: documentError } = await supabase
    .from("documents")
    .select("title, storage_path, external_url")
    .eq("view_token", token)
    .maybeSingle();

  if (documentError) return { doc: null, error: documentError.message };

  if (document?.storage_path || document?.external_url) {
    return {
      doc: {
        title: document.title,
        bucket: DOCUMENT_BUCKET,
        storagePath: document.storage_path,
        downloadName: `${document.title.replace(/[^\w.-]+/g, "_") || "document"}.pdf`,
        externalUrl: document.external_url,
      },
      error: null,
    };
  }

  return { doc: null, error: null };
}

export async function ensureInvoicePdf(invoiceId: string): Promise<
  | {
      ok: true;
      invoice: InvoiceRow;
      client: ClientRow;
      viewToken: string;
    }
  | { ok: false; error: string }
> {
  const result = await ensurePdf<InvoiceRow>({
    table: "invoices",
    id: invoiceId,
    bucket: INVOICE_BUCKET,
    clientId: (invoice) => invoice.client_id,
    render: async (invoice, client) =>
      renderInvoicePdf({
        number: invoice.number,
        title: invoice.title,
        amount_cents: invoice.amount_cents,
        currency: invoice.currency,
        status: invoice.status,
        issued_at: invoice.issued_at,
        due_at: invoice.due_at,
        notes: invoice.notes,
        clientName: client.name,
        clientEmail: client.primary_email,
        clientCompany: client.company,
      }),
  });

  if (!result.ok) return result;
  return {
    ok: true,
    invoice: result.row,
    client: result.client,
    viewToken: result.viewToken,
  };
}

export async function getPdfBytesForView(
  doc: ViewableDoc,
): Promise<{ bytes: Buffer; error: null } | { bytes: null; error: string }> {
  if (!doc.storagePath) {
    return { bytes: null, error: "No PDF available." };
  }

  const downloaded = await downloadPrivatePdf(doc.bucket, doc.storagePath);
  if (downloaded.error || !downloaded.data) {
    return { bytes: null, error: downloaded.error ?? "Download failed." };
  }
  return {
    bytes: Buffer.from(await downloaded.data.arrayBuffer()),
    error: null,
  };
}
