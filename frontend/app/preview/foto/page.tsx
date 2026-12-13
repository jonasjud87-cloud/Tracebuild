import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import Abschluss from "./Abschluss";
import Aufgang from "./Aufgang";
import Woerter from "./Woerter";
import Navbar from "../Navbar";
import Zeiger from "../Zeiger";
import Unternehmen from "../Unternehmen";
import Produkte from "../Produkte";
import Team from "../Team";
import Kontakt from "../Kontakt";
import FotoHero from "./FotoHero";
import styles from "../preview.module.css";
import blatt from "./foto.module.css";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], weight: ["400", "600", "700"] });

export const metadata: Metadata = { title: "Tracebuild Entwurf Foto", robots: { index: false } };

export default function FotoPreviewPage() {
  return (
    <main className={`${styles.page} ${jakarta.className}`}>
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
