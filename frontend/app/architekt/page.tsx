import type { Metadata } from "next";
import "@/components/landing/v3/landing.css";
import AuthHashRedirect from "@/components/auth/AuthHashRedirect";
import SmoothScrollProvider from "@/components/landing/v3/SmoothScrollProvider";
import LandingShell from "@/components/landing/v3/LandingShell";
import IntroOverlay from "@/components/landing/v3/IntroOverlay";
import Navbar from "@/components/landing/v3/Navbar";
import Hero from "@/components/landing/v3/Hero";
import Problem from "@/components/landing/v3/Problem";
import Approach from "@/components/landing/v3/Approach";
import Product from "@/components/landing/v3/Product";
import Quality from "@/components/landing/v3/Quality";
import Footer from "@/components/landing/v3/Footer";

const TITLE = "TRACEBUILD Architect - Zeichnungen prüfen, Normen einhalten";
const DESCRIPTION =
  "Pläne als PDF hochladen, KI-Prüfung gegen geltende Normen, eine klare Übersicht der Befunde. TRACEBUILD Architect prüft - ändern und freigeben bleibt bei Ihrem Team.";

export const metadata: Metadata = {
  metadataBase: new URL("https://architect.tracebuild.ch"),
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "https://architect.tracebuild.ch" },
  openGraph: { type: "website", locale: "de_CH", siteName: "TRACEBUILD", title: TITLE, description: DESCRIPTION, url: "https://architect.tracebuild.ch" },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION },
};

export default function ArchitektPage({ searchParams }: { searchParams: { intro?: string } }) {
  return (
    <SmoothScrollProvider>
      <AuthHashRedirect />
      <LandingShell theme="architect">
        {searchParams.intro !== undefined && <IntroOverlay product="Architect" />}
        <a href="#tb-main" className="tbl-skip">
          Zum Inhalt springen
        </a>
        <Navbar />
        <main id="tb-main">
          <Hero />
          <Problem />
          <Approach />
          <Product />
          <Quality />
        </main>
        <Footer />
      </LandingShell>
    </SmoothScrollProvider>
  );
}
