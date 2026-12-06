import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ADMIN_EMAILS } from "@/lib/auth";
import { canUsePortal, portalDisplayName, portalInitials } from "@/lib/portal-access";
import { jakarta as font } from "@/lib/fonts";
import PortalShell from "@/components/portal/PortalShell";

export const metadata: Metadata = {
  title: "Unternehmens-Hub - TRACEBUILD",
  robots: { index: false, follow: false },
};

export default async function PortalHubLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/portal/login");
  if (!canUsePortal(user, ADMIN_EMAILS)) redirect("/");

  const email = user.email ?? "";
  const name = portalDisplayName(user);
  const roleLabel = ADMIN_EMAILS.has(email.toLowerCase()) ? "Admin" : "Team";

  return (
    <div className={font.className}>
      <PortalShell name={name} email={email} roleLabel={roleLabel} initials={portalInitials(name, email)}>
        {children}
      </PortalShell>
    </div>
  );
}
