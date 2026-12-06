import type { Metadata } from "next";
import LoginForm from "@/app/(auth)/LoginForm";

export const metadata: Metadata = {
  title: "Unternehmens-Login - TRACEBUILD",
  robots: { index: false, follow: false },
};

export default function PortalLoginPage() {
  return (
    <LoginForm
      redirectTo="/portal"
      title="Unternehmens-Login"
      subtitle="Interner Zugang für das TRACEBUILD-Team"
    />
  );
}
