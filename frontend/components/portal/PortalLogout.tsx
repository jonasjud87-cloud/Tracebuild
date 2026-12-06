"use client";

import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function PortalLogout({ className }: { className?: string }) {
  const router = useRouter();

  async function handleLogout() {
    await createClient().auth.signOut();
    router.push("/portal/login");
    router.refresh();
  }

  return (
    <button type="button" onClick={handleLogout} className={className}>
      Abmelden
    </button>
  );
}
