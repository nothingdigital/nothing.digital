"use client";

import * as React from "react";

import { draftNewsletterFromKbAction } from "@/app/admin/docs/actions";
import { adminControlClass } from "@/components/admin/admin-form";
import { HitlDraftShell } from "@/components/admin/hitl-draft-shell";

type DraftResult = {
  ok: true;
  subject: string;
  htmlBody: string;
  listmonkOk: boolean;
  listmonkError?: string;
};

type Props = {
  pageId: string;
};

/** HITL panel for drafting a Listmonk campaign from an approved KB page. */
export function KbNewsletterDraftPanel({ pageId }: Props) {
  const [open, setOpen] = React.useState(false);
  const [status, setStatus] = React.useState<
    "idle" | "drafting" | "sending" | "sent" | "error"
  >("idle");
  const [error, setError] = React.useState<string | null>(null);
  const [warning, setWarning] = React.useState<string | null>(null);
  const [draft, setDraft] = React.useState<DraftResult | null>(null);
  const [subject, setSubject] = React.useState("");

  async function onDraft() {
    setOpen(true);
    setStatus("drafting");
    setError(null);
    setWarning(null);
    setDraft(null);

    const result = await draftNewsletterFromKbAction(pageId);
    if (!result.ok) {
      setStatus("error");
      setError(result.error);
      return;
    }

    setDraft(result);
    setSubject(result.subject);
    if (!result.listmonkOk && result.listmonkError) {
      setWarning(
        `AI draft ready, but Listmonk draft failed: ${result.listmonkError}`,
      );
    }
    setStatus("idle");
  }

  return (
    <div className="mt-2 border-t border-border pt-2">
      <HitlDraftShell
        title="Newsletter campaign draft"
        closedLabel="Draft newsletter"
        open={open}
        status={status}
        error={error}
        warning={warning}
        statusNote={
          draft?.listmonkOk ? (
            <span className="text-xs text-muted-foreground">
              Listmonk draft created.
            </span>
          ) : null
        }
        onDraft={onDraft}
        onDiscard={() => {
          setOpen(false);
          setDraft(null);
          setSubject("");
          setError(null);
          setWarning(null);
          setStatus("idle");
        }}
      >
        {draft ? (
          <div className="space-y-3">
            <label className="flex flex-col gap-1 text-xs text-muted-foreground">
              Subject
              <input
                className={adminControlClass}
                value={subject}
                onChange={(event) => setSubject(event.target.value)}
                disabled={status === "drafting"}
              />
            </label>
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground">HTML preview</p>
              {/* ponytail: admin-only preview of AI-generated HTML; Listmonk is the real editor. */}
              <div
                className="max-h-96 overflow-y-auto rounded-md border border-border bg-muted/20 p-4 text-sm"
                // eslint-disable-next-line react/no-danger
                dangerouslySetInnerHTML={{ __html: draft.htmlBody }}
              />
            </div>
          </div>
        ) : null}
      </HitlDraftShell>
    </div>
  );
}
