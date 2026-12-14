import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import Intro from "@/components/site/Intro";
import Navbar from "@/components/site/Navbar";
import Zeiger from "@/components/site/Zeiger";
import Kontakt from "@/components/site/Kontakt";
import Abschluss from "@/components/site/Abschluss";
import Aufgang from "@/components/site/Aufgang";
import base from "@/components/site/page.module.css";
import blatt from "@/components/site/foto.module.css";
import AuthHashRedirect from "@/components/auth/AuthHashRedirect";
import Szenen from "./Szenen";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], weight: ["400", "600", "700"] });

const TITLE = "Tracebuild Architect - Zeichnungen prüfen, Normen einhalten";
const DESCRIPTION =
  "Pläne als PDF hochladen, KI-Prüfung gegen geltende Normen, eine klare Übersicht der Befunde. Tracebuild Architect prüft - ändern und freigeben bleibt bei Ihrem Team.";

export const metadata: Metadata = {
  metadataBase: new URL("https://architect.tracebuild.ch"),
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "https://architect.tracebuild.ch" },
  openGraph: { type: "website", locale: "de_CH", siteName: "Tracebuild", title: TITLE, description: DESCRIPTION, url: "https://architect.tracebuild.ch" },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION },
};

export default function ArchitectPage() {
  return (
    <main className={`${base.page} ${jakarta.className}`}>
      <AuthHashRedirect />
      <Intro />
      <Navbar architect />
      <Zeiger />
      <div className={blatt.sheet}>
        <Szenen />
        <Kontakt />
      </div>
      <Aufgang><Abschluss architect /></Aufgang>
    </main>
  );
}
