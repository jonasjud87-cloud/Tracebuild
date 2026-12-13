import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import Navbar from "../../Navbar";
import Zeiger from "../../Zeiger";
import Kontakt from "../../Kontakt";
import Abschluss from "../Abschluss";
import Aufgang from "../Aufgang";
import base from "../../preview.module.css";
import blatt from "../foto.module.css";
import Szenen from "./Szenen";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], weight: ["400", "600", "700"] });

export const metadata: Metadata = { title: "Tracebuild Architect - Entwurf", robots: { index: false } };

export default function ArchitectPage() {
  return (
    <main className={`${base.page} ${jakarta.className}`}>
      <Navbar />
      <Zeiger />
      <div className={blatt.sheet}>
        <Szenen />
        <Kontakt />
      </div>
      <Aufgang><Abschluss /></Aufgang>
    </main>
  );
}
