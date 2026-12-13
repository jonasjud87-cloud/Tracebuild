import type { ReactNode } from "react";
import { Plus_Jakarta_Sans } from "next/font/google";
import Navbar from "@/components/site/Navbar";
import Zeiger from "@/components/site/Zeiger";
import Abschluss from "@/components/site/Abschluss";
import base from "@/components/site/page.module.css";
import styles from "./rechtsseite.module.css";
import { HomeLink } from "./Company";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], weight: ["400", "600", "700"] });

type Props = { title: string; intro?: string; sections: [string, ReactNode][]; note?: string };

// Gemeinsames Geruest fuer Datenschutz und Impressum
export default function Rechtsseite({ title, intro, sections, note }: Props) {
  return (
    <main className={`${base.page} ${jakarta.className}`}>
      <Navbar />
      <Zeiger />
      <header className={styles.head}>
        <HomeLink>← Zur Startseite</HomeLink>
        <h1>{title}</h1>
        {intro && <p>{intro}</p>}
      </header>
      <div className={styles.list}>
        {sections.map(([heading, content]) => (
          <section key={heading} className={styles.card}>
            <h2>{heading}</h2>
            <div>{content}</div>
          </section>
        ))}
        {note && <p className={styles.note}>{note}</p>}
      </div>
      <Abschluss />
    </main>
  );
}
