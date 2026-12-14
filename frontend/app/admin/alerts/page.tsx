import { redirect } from "next/navigation";
import { getAuthUser } from "@/lib/auth";
import AdminShell from "@/components/admin/shell/AdminShell";
import AlertsView from "@/components/admin/alerts/AlertsView";

export const dynamic = "force-dynamic";

export default async function AdminAlertsPage() {
  const user = await getAuthUser();
  if (!user) redirect("/login");
  if (user.role === "org_admin") redirect("/admin/org");
  if (user.role !== "super_admin") redirect("/dashboard");

  return (
    <AdminShell userEmail={user.email}>
      <AlertsView />
    </AdminShell>
  );
}
