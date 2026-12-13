import type { Metadata } from "next";
import LoginKarte from "@/components/site/LoginKarte";

export const metadata: Metadata = {
  title: "Unternehmens-Login - Tracebuild",
  robots: { index: false, follow: false },
};

export default function PortalLoginPage() {
  return <LoginKarte redirectTo="/portal" title="Unternehmens-Login" homeHref="/" />;
}
