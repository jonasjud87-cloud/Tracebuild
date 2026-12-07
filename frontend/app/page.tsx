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

const TITLE = "Tracebuild - Softwarelösungen für Fachbereiche";
const DESCRIPTION =
  "Tracebuild entwickelt Softwarelösungen für Fachbereiche mit hohen Ansprüchen an Genauigkeit und Nachvollziehbarkeit. Erste Lösung: Tracebuild Architect.";

const STRUCTURED_DATA = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": "https://www.tracebuild.ch/#website",
      name: "Tracebuild",
      alternateName: ["TRACEBUILD", "TraceBuild"],
      url: "https://www.tracebuild.ch",
      inLanguage: "de-CH",
    },
    {
      "@type": "Organization",
      "@id": "https://www.tracebuild.ch/#organization",
      name: "Tracebuild",
      alternateName: ["TRACEBUILD", "TraceBuild"],
      url: "https://www.tracebuild.ch",
      logo: "https://www.tracebuild.ch/landing/logo-tb-beige.svg",
      description: DESCRIPTION,
      email: "info@tracebuild.ch",
      address: { "@type": "PostalAddress", addressLocality: "Mels", addressRegion: "SG", addressCountry: "CH" },
    },
  ],
};

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "https://www.tracebuild.ch" },
  openGraph: { type: "website", locale: "de_CH", siteName: "Tracebuild", title: TITLE, description: DESCRIPTION, url: "https://www.tracebuild.ch" },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION },
};

export default function CompanyPage() {
  return (
    <SmoothScrollProvider>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(STRUCTURED_DATA) }} />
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
