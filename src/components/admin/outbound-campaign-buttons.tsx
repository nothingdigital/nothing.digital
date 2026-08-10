"use client";

import { useTransition } from "react";

import { markLeadCampaignAction } from "@/app/admin/outbound/actions";
import { Button } from "@/components/ui/button";

export function OutboundCampaignButtons({
  leadId,
  sentAt,
  repliedAt,
}: {
  leadId: string;
  sentAt: string | null;
  repliedAt: string | null;
}) {
  const [pending, startTransition] = useTransition();

  function mark(field: "sent" | "replied") {
    startTransition(async () => {
      const formData = new FormData();
      formData.set("id", leadId);
      formData.set("field", field);
      await markLeadCampaignAction(formData);
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {!sentAt ? (
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => mark("sent")}
          disabled={pending}
        >
          {pending ? "Saving…" : "Mark sent"}
        </Button>
      ) : (
        <span className="text-xs text-muted-foreground">
          Sent {new Date(sentAt).toLocaleDateString()}
        </span>
      )}
      {!repliedAt ? (
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => mark("replied")}
          disabled={pending}
        >
          {pending ? "Saving…" : "Mark replied"}
        </Button>
      ) : (
        <span className="text-xs text-muted-foreground">
          Replied {new Date(repliedAt).toLocaleDateString()}
        </span>
      )}
    </div>
  );
}
