/** Pure helpers for map → outbound insert decisions (no Supabase). */

function hostOf(url: string): string | null {
  const host = url
    .replace(/^https?:\/\//, "")
    .split("/")[0]
    ?.toLowerCase();
  return host || null;
}

export function isBlockedByDnc(
  blocklist: Set<string>,
  email: string | null | undefined,
  website: string | null | undefined,
): boolean {
  const emailKey = email?.trim().toLowerCase();
  if (emailKey) {
    if (blocklist.has(emailKey)) return true;
    const emailDomain = emailKey.split("@")[1];
    if (emailDomain && blocklist.has(emailDomain)) return true;
  }
  if (!website) return false;
  const host = hostOf(website);
  return Boolean(host && blocklist.has(host));
}
