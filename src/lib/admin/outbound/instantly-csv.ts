import { escapeCsvField } from "@/lib/admin/newsletter-csv";

import { isBlockedByDnc } from "./map-lead";
import { listDoNotContact } from "./queries";

export type InstantlyExportLead = {
  id?: string;
  email: string | null;
  name: string;
  website: string | null;
  phone: string | null;
  city: string;
  score: number;
  reasons: string[];
  status: string;
  personalization?: string | null;
};

function cell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return "";
  return escapeCsvField(String(value));
}

const HEADER =
  "email,companyName,website,phone,city,score,reasons,personalization";

/** Instantly-friendly subset — mirrors scripts/lead-finder/csv.ts */
export async function buildInstantlyCsv(leads: InstantlyExportLead[]): Promise<{
  csv: string;
  skipped: number;
  includedIds: string[];
}> {
  const dnc = await listDoNotContact();
  const blocklist = new Set(
    (dnc.rows ?? []).map((row) => row.email_or_domain.toLowerCase()),
  );

  const lines = [HEADER];
  let skipped = 0;
  const includedIds: string[] = [];

  for (const lead of leads) {
    if (lead.status !== "approved" || !lead.email) continue;
    if (isBlockedByDnc(blocklist, lead.email, lead.website)) {
      skipped++;
      continue;
    }
    if (lead.id) includedIds.push(lead.id);
    lines.push(
      [
        cell(lead.email),
        cell(lead.name),
        cell(lead.website),
        cell(lead.phone),
        cell(lead.city),
        cell(lead.score),
        cell(lead.reasons.join("|")),
        cell(lead.personalization),
      ].join(","),
    );
  }

  if (skipped > 0) {
    console.log(`[instantly-csv] skipped ${skipped} blocked lead(s)`);
  }

  return { csv: `${lines.join("\n")}\n`, skipped, includedIds };
}

export function countApprovedReady(leads: InstantlyExportLead[]): number {
  return leads.filter(
    (lead) => lead.status === "approved" && Boolean(lead.email),
  ).length;
}

export function countMissingPersonalization(
  leads: InstantlyExportLead[],
): number {
  return leads.filter(
    (lead) => lead.status === "approved" && !lead.personalization,
  ).length;
}
