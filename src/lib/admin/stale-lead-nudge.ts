export type LeadKind = "inbox" | "outbound";

export type DraftNudgeResponse = {
  to: string;
  subject: string;
  html: string;
  text: string;
};
