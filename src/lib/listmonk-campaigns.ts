import { escapeHtml } from "@/lib/email/templates";
import { env } from "@/lib/env";

export type CreateDraftCampaignInput = {
  subject: string;
  htmlBody: string;
  preheader?: string;
};

export type CreateDraftCampaignResult =
  { ok: true } | { ok: false; error: string };

/**
 * Create a draft campaign in Listmonk.
 * ponytail: Requires LISTMONK_URL, LISTMONK_API_KEY, and LISTMONK_LIST_ID.
 * The preheader is merged into the top of the HTML body as hidden preview text.
 */
export async function createDraftCampaign(
  input: CreateDraftCampaignInput,
): Promise<CreateDraftCampaignResult> {
  const listmonkUrl = env.private.LISTMONK_URL;
  const apiKey = env.private.LISTMONK_API_KEY;
  const listIdRaw = env.private.LISTMONK_LIST_ID;

  if (!listmonkUrl || !apiKey || !listIdRaw) {
    return { ok: false, error: "unconfigured" };
  }

  const listId = Number(listIdRaw);
  if (!Number.isFinite(listId)) {
    return { ok: false, error: "unconfigured" };
  }

  const base = listmonkUrl.replace(/\/$/, "");
  const body = input.preheader
    ? `<div style="display:none;font-size:1px;color:#ffffff;line-height:1px;max-height:0px;max-width:0px;opacity:0;overflow:hidden;">${escapeHtml(input.preheader)}</div>\n${input.htmlBody}`
    : input.htmlBody;

  try {
    const response = await fetch(`${base}/api/campaigns`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `token ${apiKey}`,
      },
      body: JSON.stringify({
        name: input.subject,
        subject: input.subject,
        type: "regular",
        content_type: "html",
        messenger: "email",
        status: "draft",
        lists: [listId],
        body,
      }),
    });

    if (!response.ok) {
      console.error(
        "[listmonk-campaigns] create campaign failed:",
        response.status,
        await response.text().catch(() => ""),
      );
      return { ok: false, error: "upstream" };
    }

    return { ok: true };
  } catch (error) {
    console.error("[listmonk-campaigns] create campaign error:", error);
    return { ok: false, error: "upstream" };
  }
}
