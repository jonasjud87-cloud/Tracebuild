import type { Metadata } from "next";
import LoginKarte from "./LoginKarte";

export const metadata: Metadata = { title: "Login - Tracebuild", robots: { index: false } };

export default function LoginPage() {
  return <LoginKarte />;
}
