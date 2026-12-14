import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import Abschluss from "@/components/site/Abschluss";
import Aufgang from "@/components/site/Aufgang";
import Woerter from "@/components/site/Woerter";
import Intro from "@/components/site/Intro";
import Navbar from "@/components/site/Navbar";
import Zeiger from "@/components/site/Zeiger";
import Unternehmen from "@/components/site/Unternehmen";
import Produkte from "@/components/site/Produkte";
import Team from "@/components/site/Team";
import Kontakt from "@/components/site/Kontakt";
import FotoHero from "@/components/site/FotoHero";
import AuthHashRedirect from "@/components/auth/AuthHashRedirect";
import styles from "@/components/site/page.module.css";
import blatt from "@/components/site/foto.module.css";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], weight: ["400", "600", "700"] });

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
    <main className={`${styles.page} ${jakarta.className}`}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(STRUCTURED_DATA) }} />
      <AuthHashRedirect />
      <Intro />
      <Navbar />
      <Zeiger />
      <div className={blatt.sheet}>
      <FotoHero />
      <Woerter />
      <Unternehmen />
      <Produkte />
      <Team />
      <Kontakt />
      </div>
      <Aufgang>
        <Abschluss />
      </Aufgang>
    </main>
  );
}
