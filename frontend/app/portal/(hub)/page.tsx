import { createClient } from "@/lib/supabase/server";
import { portalDisplayName } from "@/lib/portal-access";
import PortalStart from "@/components/portal/PortalStart";

export default async function PortalStartPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const first = portalDisplayName(user).split(/\s+/)[0] ?? "";
  return <PortalStart first={first} />;
}
