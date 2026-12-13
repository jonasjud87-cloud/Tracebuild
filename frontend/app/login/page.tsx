import type { Metadata } from "next";
import LoginKarte from "@/components/site/LoginKarte";

export const metadata: Metadata = { title: "Login - Tracebuild", robots: { index: false } };

export default function LoginPage() {
  return <LoginKarte redirectTo="/admin" title="Software-Login" homeHref="/architekt" software />;
}
