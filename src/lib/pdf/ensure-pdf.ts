import { randomBytes } from "node:crypto";

import type { ClientRow } from "@/lib/admin/client-ops-queries";
import { uploadPrivatePdf } from "@/lib/pdf/storage";
import { getServiceRoleClient } from "@/lib/supabase/server";

export type EnsurePdfInput<T> = {
  table: string;
  id: string;
  bucket: string;
  clientId: (row: T) => string;
  render: (row: T, client: ClientRow) => Promise<Buffer>;
};

export async function ensurePdf<
  T extends {
    id: string;
    storage_path: string | null;
    view_token: string | null;
  },
>(
  input: EnsurePdfInput<T>,
): Promise<
  | { ok: true; row: T; client: ClientRow; viewToken: string }
  | { ok: false; error: string }
> {
  const supabase = getServiceRoleClient();
  if (!supabase) {
    return { ok: false, error: "Supabase is not configured." };
  }

  const { data: row, error } = await supabase
    .from(input.table)
    .select("*")
    .eq("id", input.id)
    .maybeSingle();

  if (error) return { ok: false, error: error.message };
  if (!row) return { ok: false, error: "Not found." };

  const typedRow = row as T;
  const clientId = input.clientId(typedRow);

  const { data: client, error: clientError } = await supabase
    .from("clients")
    .select("*")
    .eq("id", clientId)
    .maybeSingle();

  if (clientError) return { ok: false, error: clientError.message };
  if (!client) return { ok: false, error: "Client not found." };

  if (typedRow.storage_path && typedRow.view_token) {
    return {
      ok: true,
      row: typedRow,
      client,
      viewToken: typedRow.view_token,
    };
  }

  const viewToken = typedRow.view_token ?? randomBytes(24).toString("hex");
  const pdfBytes = await input.render(typedRow, client);
  const storagePath = `${clientId}/${typedRow.id}.pdf`;
  const upload = await uploadPrivatePdf(input.bucket, storagePath, pdfBytes);
  if (!upload.ok) return { ok: false, error: upload.error };

  const { data: updated, error: updateError } = await supabase
    .from(input.table as any)
    .update({
      storage_path: storagePath,
      view_token: viewToken,
      updated_at: new Date().toISOString(),
    } as any)
    .eq("id", input.id)
    .select("*")
    .single();

  if (updateError || !updated) {
    return { ok: false, error: updateError?.message ?? "Update failed." };
  }

  return { ok: true, row: updated as unknown as T, client, viewToken };
}
