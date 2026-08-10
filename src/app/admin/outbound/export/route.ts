import { NextResponse } from "next/server";

import { requireAdminApi } from "@/lib/admin/auth";
import { buildInstantlyCsv } from "@/lib/admin/outbound/instantly-csv";
import { listLeadCandidates } from "@/lib/admin/outbound/queries";
import { getServiceRoleClient } from "@/lib/supabase/server";

export async function GET() {
  const { error: authError } = await requireAdminApi();
  if (authError) return authError;

  const { rows, error } = await listLeadCandidates({ status: "approved" });
  if (error) {
    return NextResponse.json({ error }, { status: 500 });
  }

  const { csv, skipped, includedIds } = await buildInstantlyCsv(rows);

  if (includedIds.length > 0) {
    const supabase = getServiceRoleClient();
    if (supabase) {
      await supabase
        .from("lead_candidates")
        .update({ exported_at: new Date().toISOString() })
        .in("id", includedIds);
    }
  }

  const date = new Date().toISOString().slice(0, 10);
  const filename = `instantly-import-${date}.csv`;

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
      "X-Instantly-Skipped": String(skipped),
    },
  });
}
