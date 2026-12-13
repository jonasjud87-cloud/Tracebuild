import type { Metadata } from "next";
import Rechtsseite from "@/components/site/Rechtsseite";

export const metadata: Metadata = { title: "Datenschutz - Tracebuild", description: "Datenschutzerklärung von Tracebuild nach Schweizer Datenschutzgesetz." };

const MAIL = "info@tracebuild.ch";

export default function DatenschutzPage() {
  return (
    <Rechtsseite
      title="Datenschutz"
      intro="Wir bearbeiten Personendaten sorgfältig und nach den Grundsätzen des Schweizer Datenschutzgesetzes (DSG). Diese Erklärung fasst zusammen, welche Daten wir zu welchem Zweck bearbeiten."
      sections={[
        ["Verantwortliche Stelle", <p key="p">Tracebuild<br />Jonas Jud &amp; Livio Thoma<br />Mels SG, Schweiz<br /><a href={`mailto:${MAIL}`}>{MAIL}</a></p>],
        ["Welche Daten wir bearbeiten", <p key="p">Bei Kontakt- und Demo-Anfragen bearbeiten wir die Angaben, die Sie uns übermitteln - in der Regel Name, E-Mail-Adresse und den Inhalt Ihrer Nachricht. Beim Betrieb der Website fallen zudem technische Server-Logs an (IP-Adresse, Zeitpunkt des Zugriffs, aufgerufene Seite, Browsertyp).</p>],
        ["Zweck der Bearbeitung", <p key="p">Wir bearbeiten diese Daten, um Ihre Anfrage zu beantworten und mit Ihnen in Kontakt zu treten, sowie zum sicheren und stabilen Betrieb der Website.</p>],
        ["Weitergabe an Dritte", <p key="p">Wir geben Ihre Daten nicht zu Werbezwecken an Dritte weiter. Für den Betrieb setzen wir sorgfältig ausgewählte Dienstleister ein (etwa für Hosting), die Daten als Auftragsbearbeiter und nur nach unseren Weisungen bearbeiten.</p>],
        ["Aufbewahrung", <p key="p">Wir bewahren Personendaten nur so lange auf, wie es für den jeweiligen Zweck oder aufgrund gesetzlicher Vorgaben nötig ist. Danach werden sie gelöscht oder anonymisiert.</p>],
        ["Ihre Rechte", <p key="p">Sie haben das Recht auf Auskunft über die zu Ihnen bearbeiteten Daten sowie auf Berichtigung oder Löschung. Wenden Sie sich dazu per E-Mail an die oben genannte Adresse.</p>],
      ]}
      note="Diese Erklärung wird bei Bedarf angepasst."
    />
  );
}
