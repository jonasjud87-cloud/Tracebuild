import type { Metadata } from "next";
import "@/components/landing/v3/landing.css";
import AuthHashRedirect from "@/components/auth/AuthHashRedirect";
import SmoothScrollProvider from "@/components/landing/v3/SmoothScrollProvider";
import LandingShell from "@/components/landing/v3/LandingShell";
import Navbar from "@/components/landing/v3/Navbar";
import Hero from "@/components/landing/v3/Hero";
import ScrollText from "@/components/landing/v3/ScrollText";
import Problem from "@/components/landing/v3/Problem";
import Approach from "@/components/landing/v3/Approach";
import Product from "@/components/landing/v3/Product";
import Quality from "@/components/landing/v3/Quality";
import Team from "@/components/landing/v3/Team";
import Footer from "@/components/landing/v3/Footer";

const TITLE = "TraceBuild Architect - Zeichnungen prüfen, Normen einhalten";
const DESCRIPTION =
  "Pläne als PDF hochladen, KI-Prüfung gegen geltende Normen, eine klare Übersicht der Befunde. TraceBuild Architect prüft - ändern und freigeben bleibt bei Ihrem Team.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "https://architect.tracebuild.ch" },
  openGraph: { type: "website", locale: "de_CH", siteName: "TraceBuild", title: TITLE, description: DESCRIPTION, url: "https://architect.tracebuild.ch" },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION },
};

export default function ArchitektPage() {
  return (
    <SmoothScrollProvider>
      <AuthHashRedirect />
      <LandingShell>
        <a href="#tb-main" className="tbl-skip">
          Zum Inhalt springen
        </a>
        <Navbar />
        <main id="tb-main">
          <Hero />
          <ScrollText />
          <Problem />
          <Approach />
          <Product />
          <Quality />
          <Team />
        </main>
        <Footer />
      </LandingShell>
    </SmoothScrollProvider>
  );
}
