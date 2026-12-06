export const PORTAL_EXTRA_EMAILS: ReadonlySet<string> = new Set([
  "jonas.jud@tracebuild.ch",
  "livio.thoma@tracebuild.ch",
  "info@tracebuild.ch",
]);

type PortalUser = { email?: string | null; email_confirmed_at?: string | null } | null | undefined;

export function canUsePortal(user: PortalUser, adminEmails: ReadonlySet<string>): boolean {
  if (!user?.email || !user.email_confirmed_at) return false;
  const email = user.email.trim().toLowerCase();
  return adminEmails.has(email) || PORTAL_EXTRA_EMAILS.has(email);
}
