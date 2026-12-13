import type { Metadata } from "next";
import Rechtsseite from "@/components/site/Rechtsseite";

export const metadata: Metadata = { title: "Impressum - Tracebuild", description: "Impressum und Kontaktangaben zu Tracebuild." };

const MAIL = "info@tracebuild.ch";

export default function ImpressumPage() {
  return (
    <Rechtsseite
      title="Impressum"
      sections={[
        ["Anbieter", <p key="p">Tracebuild<br />Jonas Jud &amp; Livio Thoma<br />Mels, St. Gallen, Schweiz</p>],
        ["Kontakt", <p key="p">Jonas Jud<br />Livio Thoma<br /><a href={`mailto:${MAIL}`}>{MAIL}</a></p>],
        ["Verantwortlich für den Inhalt", <p key="p">Jonas Jud &amp; Livio Thoma<br />Mels, St. Gallen, Schweiz</p>],
        ["Zweck und Leistungsumfang", <>
          <p>Tracebuild bietet digitale Lösungen zur Unterstützung bei der Prüfung von Planunterlagen. Die auf dieser Website beschriebenen Funktionen und Prüfergebnisse dienen der Unterstützung der fachlichen Prüfung und ersetzen keine eigenständige fachliche, rechtliche oder planerische Beurteilung.</p>
          <p>Die Verantwortung für die Prüfung, Beurteilung und Freigabe von Planunterlagen verbleibt jederzeit bei den Nutzenden.</p>
        </>],
        ["Haftungsausschluss", <>
          <p>Die Inhalte dieser Website werden mit angemessener Sorgfalt erstellt und laufend weiterentwickelt. Trotz sorgfältiger Prüfung kann keine Gewähr für die Richtigkeit, Vollständigkeit, Aktualität oder Fehlerfreiheit der bereitgestellten Informationen übernommen werden.</p>
          <p>Insbesondere können automatisiert bzw. softwaregestützt erstellte Prüfergebnisse Fehler oder Unvollständigkeiten enthalten. Tracebuild übernimmt keine Gewähr dafür, dass sämtliche relevanten Normen, Vorschriften oder Abweichungen erkannt werden.</p>
          <p>Die Nutzung der auf dieser Website und innerhalb von Tracebuild bereitgestellten Informationen erfolgt in eigener Verantwortung. Eine abschliessende fachliche Prüfung und die Freigabe von Plänen obliegen den zuständigen bzw. verantwortlichen Fachpersonen.</p>
        </>],
        ["Externe Links", <p key="p">Diese Website kann Links zu externen Websites Dritter enthalten. Tracebuild hat keinen Einfluss auf deren Inhalte und übernimmt dafür keine Verantwortung. Für die Inhalte der verlinkten Websites sind ausschliesslich deren Betreiber verantwortlich.</p>],
        ["Urheberrecht", <>
          <p>Sämtliche Inhalte dieser Website, insbesondere Texte, Grafiken, Logos, Bilder, Designs und Softwarebestandteile, sind urheberrechtlich geschützt.</p>
          <p>Die Vervielfältigung, Bearbeitung, Verbreitung oder sonstige Verwendung von Inhalten bedarf der vorgängigen schriftlichen Zustimmung von Tracebuild, soweit keine gesetzliche Ausnahme besteht.</p>
        </>],
        ["Angaben zur Rechtsform", <p key="p">Rechtsform: [wird ergänzt]<br />Geschäftsadresse: [wird ergänzt]<br />UID / Handelsregisternummer: [wird ergänzt]</p>],
      ]}
    />
  );
}
