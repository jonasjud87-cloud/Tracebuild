"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Plus_Jakarta_Sans } from "next/font/google";
import { createClient } from "@/lib/supabase/client";
import Zeiger from "./Zeiger";
import styles from "./login.module.css";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], weight: ["400", "600", "700"] });

type Props = {
  redirectTo: string;
  title: string;
  homeHref: string;
  software?: boolean; // Software-Login: bisheriges Bild statt Firmenbild
};

export default function LoginKarte({ redirectTo, title, homeHref, software = false }: Props) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    const { error } = await createClient().auth.signInWithPassword({ email, password });
    if (error) {
      setError(error.message === "Invalid login credentials" ? "E-Mail oder Passwort stimmt nicht." : error.message);
      setLoading(false);
      return;
    }
    router.push(redirectTo);
    router.refresh();
  }

  return (
    <main className={`${styles.page} ${jakarta.className}`}>
      <Zeiger />
      <section className={`${styles.photo}${software ? ` ${styles.software}` : ""}`}>
        <a href={homeHref} aria-label="Tracebuild Startseite">
          <img src="/landing/site/logo-white.png" alt="Tracebuild" />
        </a>
        <p>Schön, bist du<br />wieder da.</p>
      </section>

      <section className={styles.side}>
        <form onSubmit={handleSubmit} className={styles.form}>
          <h1>{title}</h1>
          <label htmlFor="email">E-Mail</label>
          <input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          <label htmlFor="password">Passwort</label>
          <div className={styles.pw}>
            <input id="password" type={showPw ? "text" : "password"} autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
            <button type="button" onClick={() => setShowPw(!showPw)} aria-pressed={showPw}>{showPw ? "Verbergen" : "Zeigen"}</button>
          </div>
          <Link href="/forgot-password" className={styles.forgot}>Passwort vergessen?</Link>
          <p role="alert" className={styles.error}>{error}</p>
          <button type="submit" disabled={loading} className={styles.submit}>{loading ? "Anmelden..." : "Anmelden"}</button>
        </form>
      </section>
    </main>
  );
}
