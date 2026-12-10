"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import styles from "../auth.module.css";
import AuthBackButton from "../AuthBackButton";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const value = email.trim();
    if (!EMAIL_RE.test(value)) { setError("Bitte eine gültige E-Mail-Adresse eingeben."); return; }
    setLoading(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.resetPasswordForEmail(value, {
        redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent("/set-password")}`,
      });
      if (error && (error.status === 429 || error.code === "over_email_send_rate_limit" || error.code === "over_request_rate_limit")) {
        setError("Es wurden gerade zu viele E-Mails versendet. Bitte in einigen Minuten erneut versuchen.");
        setLoading(false);
        return;
      }
      setSent(true);
    } catch {
      setError("Die Anfrage konnte nicht gesendet werden. Bitte erneut versuchen.");
    }
    setLoading(false);
  }

  return (
    <>
      <AuthBackButton />
      <div className={`${styles.glass} ${styles.card}`}>
        <div className={styles.head}>
          <Image className={styles.mark} style={{ width: 40, height: "auto" }} src="/landing/logo-tb-dark.svg" alt="TRACEBUILD" width={40} height={61} unoptimized priority />
          <h1 className={styles.title}>Passwort vergessen</h1>
          <p className={styles.subtitle}>
            {sent ? "Bitte prüfe dein Postfach" : "Wir senden dir einen Link zum Zurücksetzen"}
          </p>
        </div>

        {sent ? (
          <p className={styles.footnote} role="status">
            Falls zu <strong>{email.trim()}</strong> ein Konto existiert, haben wir eine E-Mail mit einem Link gesendet.
            Der Link ist nur kurze Zeit gültig. Schau bei Bedarf auch im Spam-Ordner nach.
          </p>
        ) : (
          <form onSubmit={handleSubmit} className={styles.form}>
            <div className={styles.group}>
              <label htmlFor="forgot-email" className={styles.label}>E-Mail</label>
              <div className={styles.control}>
                <input
                  id="forgot-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className={`${styles.input} ${styles.inputPlain}`}
                />
              </div>
            </div>

            <div role="alert">
              {error && <p className={styles.error}>{error}</p>}
            </div>

            <button type="submit" disabled={loading} className={styles.submit}>
              {loading ? "Wird gesendet..." : "Link senden →"}
            </button>
          </form>
        )}

        <p className={styles.footnote}>
          <Link href="/login" className={styles.link}>Zurück zur Anmeldung</Link>
        </p>
      </div>
    </>
  );
}
