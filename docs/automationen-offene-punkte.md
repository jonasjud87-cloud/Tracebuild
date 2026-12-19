# Automationen: offene Punkte und Entscheide

Stand: 17.12.2026, Branch `feature/automationen`. Nichts davon ist gegen Produktion ausgeführt.

## Vor dem Go-live (Freigabe Jonas)

- [ ] Migration `supabase/migrations/20261217000001_automations.sql` prüfen und vor dem Merge ausführen. Ohne sie erscheinen die Karten, Vorschau, Ausführung und Verlauf melden «Migration fehlt».

## Entscheide (Standard gemäss Plan, änderbar)

1. **KI-Schritte:** keine in Version 1. Die Schrittart `ki` ist vorgesehen, der Runner lehnt sie ab.
2. **Vertragstext:** nur Überschriften, Kundendaten und Platzhalter, markiert als «ENTWURF – nicht rechtlich geprüft». Keine Klauseln, kein Versand. Den Text liefert Jonas oder eine juristische Fachperson.
3. **GitHub-Konto:** Empfehlung Organisation. Die Karte bleibt «nicht eingerichtet», bis der Schritt gebaut ist, auch mit gesetzter Env.
4. **GitHub-Token:** eigenes `AUTOMATION_GITHUB_TOKEN`, das Monitoring-Token bleibt lesend.
5. **Zugriff:** Kunden, Verträge und Verlauf nur für Admins, auf dem Server geprüft. Andere Hub-Nutzer sehen die Karten ohne Knopf.
6. **Gleichnamiger Kunde:** Warnung in der Vorschau, keine Sperre.

## Offene Punkte

1. **GitHub-Repo:** Konto festlegen, Token mit Recht zum Erstellen, Existenzprüfung vor einer Wiederaufnahme.
2. **Verträge:** geprüfte Vorlage, danach PDF, Versand und Signatur.
3. **KI-Schritte:** Budget je Monat, Kosten je Aufruf, Freigabe vor Aussenwirkung. Vorbild ist das Budget des Ideen-Radars (`hub_idea_reserve`).
4. **Architect-Mandant:** anlegen und mit `hub_customers.organization_id` verknüpfen. Verlangt `super_admin`.
5. **Kundenverwaltung:** Bearbeiten, Löschen, Aufbewahrungsfrist. Löschen geht heute nur per SQL. Eingaben eines Laufs werden nach Erfolg geleert, bei einem fehlgeschlagenen, nie fortgesetzten Lauf bleiben sie gespeichert.
6. **Kunden-Onboarding:** Kunde, Vertrag und Repo als Kette.
7. **Rechte `hub_products` und `hub_product_*`:** `20261209000001_products.sql` aktiviert RLS, entzieht `anon` und `authenticated` aber die Rechte nicht. Das `revoke` in einer eigenen Migration nachholen.
8. **Audit-Log:** Bricht die Datenbank genau beim Speichern eines Laufs ab, fehlt der Eintrag `automation_run`. Der Verlauf zeigt den Lauf trotzdem.
