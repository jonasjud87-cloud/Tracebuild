import type { Metadata } from "next";
import "@/components/landing/v3/landing.css";
import AuthHashRedirect from "@/components/auth/AuthHashRedirect";
import SmoothScrollProvider from "@/components/landing/v3/SmoothScrollProvider";
import LandingShell from "@/components/landing/v3/LandingShell";
import IntroOverlay from "@/components/landing/v3/IntroOverlay";
import ScrollText from "@/components/landing/v3/ScrollText";
import Team from "@/components/landing/v3/Team";
import CompanyNavbar from "@/components/landing/company/CompanyNavbar";
import CompanyHero from "@/components/landing/company/CompanyHero";
import About from "@/components/landing/company/About";
import Solutions from "@/components/landing/company/Solutions";
import Values from "@/components/landing/company/Values";
import CompanyFooter from "@/components/landing/company/CompanyFooter";

const TITLE = "TRACEBUILD - Softwarelösungen für Fachbereiche";
const DESCRIPTION =
  "TRACEBUILD entwickelt Softwarelösungen für Fachbereiche, in denen Genauigkeit und Nachvollziehbarkeit zählen. Erste Lösung: TRACEBUILD Architect, die Planprüfung gegen geltende Normen.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "https://www.tracebuild.ch" },
  openGraph: { type: "website", locale: "de_CH", siteName: "TRACEBUILD", title: TITLE, description: DESCRIPTION, url: "https://www.tracebuild.ch" },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION },
};

export default function CompanyPage() {
  return (
    <SmoothScrollProvider>
      <AuthHashRedirect />
      <LandingShell>
        <IntroOverlay />
        <a href="#tb-main" className="tbl-skip">
          Zum Inhalt springen
        </a>
        <CompanyNavbar />
        <main id="tb-main">
          <CompanyHero />
          <ScrollText />
          <About />
          <Solutions />
          <Values />
          <Team />
        </main>
        <CompanyFooter />
      </LandingShell>
    </SmoothScrollProvider>
  );
}
