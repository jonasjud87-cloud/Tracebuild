# Auth-E-Mail-Vorlagen

Supabase Auth verschickt Einladungs- und Passwort-Mails über eigene Vorlagen,
die **im Supabase-Dashboard** gepflegt werden (nicht im Code) — es gibt in
diesem Projekt keine `supabase/config.toml`-Anbindung, über die sie sich per
CLI ausrollen liessen. Die HTML-Dateien hier sind die versionierte Quelle;
zum Wirksamwerden müssen sie manuell eingefügt werden:

1. Supabase-Dashboard → Projekt → **Authentication → Email Templates**
2. **Invite user** → Message body → Inhalt von [`invite.html`](invite.html) einfügen,
   Subject z. B. `Willkommen bei Tracebuild`
3. **Reset password** → Message body → Inhalt von [`reset-password.html`](reset-password.html) einfügen,
   Subject z. B. `Ihr Tracebuild-Passwort zurücksetzen`
4. **Change Email Address** → Message body → Inhalt von [`change-email.html`](change-email.html) einfügen,
   Subject z. B. `Neue E-Mail-Adresse für Tracebuild bestätigen` (wird beim Ändern der Adresse im Profil verschickt)
5. **Confirm sign up** → Message body → Inhalt von [`confirm-signup.html`](confirm-signup.html) einfügen,
   Subject z. B. `Bestätigen Sie Ihre E-Mail-Adresse für Tracebuild` (Selbstregistrierung über /register)
6. Speichern.

Stand 1. November 2026: alle vier Vorlagen samt deutschen Betreffzeilen sind im Dashboard eingespielt.

Am 10. November 2026 (Commit «Neues Logo, … PDFs und E-Mails auf Schwarz/Graphit/Beige») wurden alle vier
HTML-Dateien und `email-logo.png` auf das neue Farbkonzept umgestellt. Ob die neuen Fassungen im Dashboard
eingespielt sind, ist hier nicht vermerkt: im Dashboard prüfen und bei Bedarf die Schritte 2 bis 6 wiederholen.

## Links in den Vorlagen (Stand 10. Dezember 2026)

Die Buttons nutzen nicht mehr `{{ .ConfirmationURL }}`, sondern
`{{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=…`. Der Einmal-Link
wird dadurch erst verbraucht, wenn die Seite im Browser läuft und die Prüfung auslöst.
Mail-Scanner (Safe Links, Virenscanner, Vorschau) rufen den Link nur ab, führen aber kein
JavaScript aus und machen ihn deshalb nicht mehr ungültig. `/auth/callback` verarbeitet
`token_hash` bereits. Nach dem Ändern müssen alle vier Vorlagen im Dashboard neu eingefügt
werden (Schritte 2 bis 6 oben). `{{ .SiteURL }}` muss `https://architect.tracebuild.ch` sein.

## URL-Konfiguration

Supabase-Dashboard → **Authentication → URL Configuration**:

- **Site URL:** `https://architect.tracebuild.ch` — daraus entstehen `{{ .SiteURL }}` (Logo) und die Links in den Mails
- **Redirect URLs:** `https://architect.tracebuild.ch/**` (und `https://www.tracebuild.ch/**` als Übergang) (zusätzlich `http://localhost:3000/**` für lokale Tests)

In Vercel muss `NEXT_PUBLIC_SITE_URL=https://architect.tracebuild.ch` gesetzt sein; daraus baut
`lib/site-url.ts` das `redirectTo` der Einladung.

## Absender

Ohne eigenen SMTP-Server verschickt Supabase die Mails von seiner Standardadresse und nur
wenige pro Stunde. Für einen Absender wie `Tracebuild <noreply@tracebuild.ch>`:
Dashboard → **Authentication → SMTP Settings** → Custom SMTP mit den Zugangsdaten eines
Mail-Anbieters (z. B. Resend, Postmark); die Domain `tracebuild.ch` muss dort mit den
angegebenen DNS-Einträgen (SPF/DKIM) verifiziert sein.

## Logo

Alle vier Vorlagen laden das Logo über `{{ .SiteURL }}/email-logo.png` —
das ist die Datei [`frontend/public/email-logo.png`](../../frontend/public/email-logo.png)
(transparenter Hintergrund, 240×240, ~3 KB). Die Mail lädt es von der in den
Auth-Einstellungen hinterlegten Site-URL. Falls dort noch die
Vercel-Preview-URL statt der echten Domain steht, zeigt das Logo erst nach
dem Umstellen korrekt an — bis dahin bricht die Mail nicht, das `<img>`
bleibt nur leer.

## Verfügbare Platzhalter

`{{ .SiteURL }}`, `{{ .ConfirmationURL }}`, `{{ .Email }}`, `{{ .Token }}`,
`{{ .TokenHash }}` — siehe [Supabase-Doku zu Email Templates](https://supabase.com/docs/guides/auth/auth-email-templates).
