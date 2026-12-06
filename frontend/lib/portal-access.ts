export const PORTAL_EXTRA_EMAILS: ReadonlySet<string> = new Set([
  "jonas.jud@tracebuild.ch",
  "livio.thoma@tracebuild.ch",
  "info@tracebuild.ch",
]);

type PortalUser = {
  email?: string | null;
  email_confirmed_at?: string | null;
  user_metadata?: Record<string, unknown> | null;
} | null | undefined;

export function canUsePortal(user: PortalUser, adminEmails: ReadonlySet<string>): boolean {
  if (!user?.email || !user.email_confirmed_at) return false;
  const email = user.email.trim().toLowerCase();
  return adminEmails.has(email) || PORTAL_EXTRA_EMAILS.has(email);
}

const GENERIC_LOCAL_PARTS = new Set(["info", "tracebuild", "admin", "office", "kontakt"]);

export function portalDisplayName(user: PortalUser): string {
  const full = user?.user_metadata?.full_name;
  if (typeof full === "string" && full.trim()) return full.trim();
  const local = (user?.email ?? "").split("@")[0] ?? "";
  const first = local.split(/[._\-+\d]/)[0] ?? "";
  if (!first || GENERIC_LOCAL_PARTS.has(first.toLowerCase())) return "";
  return first.charAt(0).toUpperCase() + first.slice(1).toLowerCase();
}

export function portalInitials(name: string, email: string): string {
  const parts = name.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (email.trim()[0] ?? "?").toUpperCase();
}
