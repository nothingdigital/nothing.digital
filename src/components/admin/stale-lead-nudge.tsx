"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import type {
  DraftNudgeResponse,
  LeadKind,
} from "@/lib/admin/stale-lead-nudge";

export function StaleLeadNudgeButton({
  id,
  kind,
}: {
  id: string;
  kind: LeadKind;
}) {
  const [draft, setDraft] = useState<DraftNudgeResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function loadDraft() {
    setLoading(true);
    setError(null);
    setDraft(null);

    try {
      const response = await fetch(
        `/api/admin/leads/${id}/draft-nudge?kind=${kind}`,
      );
      const data = (await response.json()) as
        DraftNudgeResponse | { error: string };

      if (!response.ok || "error" in data) {
        setError("error" in data ? data.error : "Draft failed.");
        return;
      }

      setDraft(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Draft failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="w-full">
      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={loadDraft}
          disabled={loading}
        >
          {loading ? "Drafting…" : "Draft re-engagement"}
        </Button>
      </div>

      {error ? <p className="mt-2 text-xs text-destructive">{error}</p> : null}

      {draft ? (
        <div className="mt-3 space-y-2 rounded-lg border border-border bg-muted/40 p-3 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-medium text-foreground">{draft.subject}</p>
            <a
              href={`mailto:${encodeURIComponent(draft.to)}?subject=${encodeURIComponent(draft.subject)}&body=${encodeURIComponent(draft.text)}`}
              className="text-xs text-primary underline-offset-4 hover:underline"
            >
              Open in email client
            </a>
          </div>
          <p className="text-xs text-muted-foreground">To: {draft.to}</p>
          <div
            className="max-h-64 overflow-auto rounded border border-border bg-card p-3 text-xs"
            dangerouslySetInnerHTML={{ __html: draft.html }}
          />
        </div>
      ) : null}
    </div>
  );
}
