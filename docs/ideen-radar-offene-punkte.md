# Ideen-Radar: offene Punkte und Entscheide

Stand: 17.12.2026, Branch `feature/ideen-radar`. Nichts davon ist gegen Produktion ausgeführt.

## Vor dem Go-live (Freigabe Jonas)

- [ ] Migration `supabase/migrations/20261214000001_ideas.sql` prüfen und ausführen (Tabellen, RLS, `hub_idea_reserve`, `hub_idea_request_elaboration`).
- [ ] Migration `supabase/migrations/20261214000002_ideas_monitoring.sql` ausführen (Ideen-Kosten im Tool-Monitoring). Sie ersetzt `monitoring_ai_costs` vollständig: vorher gegen den aktuellen Stand in Produktion vergleichen.
- [ ] Monatsbudget setzen. Ohne Budget (`NULL`) laufen nur die freien Quellen, keine KI-Schritte, und die UI zeigt den Hinweis. Vorschlag: 20 USD.
- [ ] Entscheid `auto_elaborate`: Standard `false`. Mit `true` entsteht der Onepager (Sonnet 5.5 mit Websuche) direkt nach einer hohen Bewertung.
- [ ] Reddit-App-Konto anlegen und Bedingungen kommerzielle Nutzung prüfen. Danach `REDDIT_CLIENT_ID` und `REDDIT_CLIENT_SECRET` in Vercel setzen. Ohne Env wird Reddit übersprungen.
- [ ] Nutzungsbedingungen Google News RSS und Stack Exchange API für kommerzielle, interne Nutzung prüfen.
- [ ] `CRON_SECRET` in Vercel prüfen. Der Cron `/api/v1/internal/ideas-tick` (täglich 04:30 UTC) wird mit dem Deploy aktiv.
- [ ] Mini-Test nach dem Deploy (verursacht Kosten, braucht Freigabe): Modell-IDs `claude-haiku-5-5`, `claude-sonnet-5-5`, strukturierte Ausgaben (`output_config.format`), `web_search_20250305`, `web_search_20260318` mit `allowed_callers: ["direct"]`, Fortsetzung nach `pause_turn`. Danach prüfen, ob in `hub_idea_ai_calls` eine Zeile `over_reserve = true` hat.
- [ ] `tracebuild.info@gmail.com` und `info@tracebuild.ch` haben keine Stimme. `tracebuild.info@gmail.com` bleibt Admin.
- [ ] Signale werden nach 90 Tagen gelöscht (zu Beginn jedes Laufs). Prüfen, ob das reicht.

## Entscheide (Standard gemäss Plan, änderbar)

- **Entscheid 3, Lauf:** eine Runde pro Woche, erster Tick ab Montag, via täglichen Cron (Vercel Hobby erlaubt nur tägliche Crons). «Lauf jetzt starten» (Admins) zählt als Runde dieser Woche: Nach einem erfolgreichen Lauf, egal welcher Art, startet in dieser Woche kein weiterer. Läufe mit Fehler, ohne Budget, mit Budgetstopp, ohne Signale oder ohne eine einzige Idee (`keine_ideen`) zählen nicht und lassen sich manuell wiederholen. Eine Wiederholung füllt nur bis zur eingestellten Zahl Ideen der Woche auf (neu und wiederbelebt); ist die Woche voll, endet sie ohne Modellaufruf als erledigt.
- **Entscheid 4, Quellen:** Hacker News, Reddit (OAuth), Stack Exchange, Google News RSS, Websuche via Haiku. Alle einzeln abschaltbar. Schwerpunkt ist die Websuche: je Lauf 12 Suchen in zwei parallelen Aufrufen zu 6 (Schweiz/DACH auf Deutsch, Weltmarkt auf Englisch), mit Branchen im Wochenwechsel.
- **Entscheid 6, Modelle:** Vorfilter und Websuche Haiku 5.5, Verdichten und Onepager (Recherche und Text) Sonnet 5.5. Opus wird nicht verwendet. Keine serverseitigen Fallbacks, weil ein anderes Modell die Preisrechnung verfälschen würde. Eine Ablehnung (`refusal`) bricht den Schritt ab.
- **Entscheid 7, Ausarbeitung:** ergibt nur einen Onepager (Problem, Zielgruppe, Lösungsidee, höchstens 5 Features, höchstens 5 Konkurrenten, Monetarisierung, grösstes Risiko, nächster Validierungsschritt). Startet nur ein Admin (oder `auto_elaborate`). Höchstens 2 Fehlversuche. Zwei Aufrufe, weil Zitate und strukturierte Ausgabe nicht zusammen gehen.
- **Bewerter:** Jonas (jonasjud87@gmail.com, jonas.jud@tracebuild.ch), Livio (livio.thoma07@gmail.com, livio.thoma@tracebuild.ch, liviocyrill.thomamanser@gmail.com). Die letzte Adresse von Livio ist eine Annahme, bitte bestätigen.
- **Ideen je Lauf:** 10, Schweiz und Weltmarkt gleichwertig, Ausgaben auf Deutsch.
- **Bewertung ändern:** möglich, solange die Idee «neu» ist, in der Detailansicht.

## Auslegung und Annahmen

- **Routing:** Drei Kriterien je 1 bis 10, Personennote = Mittel. Entscheid erst, wenn alle Bewerter gestimmt haben. «Hoch» heisst: Mittel über beide Personen ≥ 8 (also 10 und 6 ergibt hoch) oder ein Joker. «Archiv» heisst: beide Personennoten ≤ 4. Sonst Backlog.
- **Joker:** höchstens 2 pro Person und Monat (Europe/Zurich). Zwei gleichzeitige Tabs derselben Person können die Grenze theoretisch um einen Joker überschreiten. Bewusst in Kauf genommen.
- **Websuche:** Kein `web_fetch`, weil die Grösse von PDF-Inhalten nicht begrenzbar ist. Beim Sammeln `web_search_20250305`, beim Onepager `web_search_20260318` mit direktem Aufruf (ohne dynamische Filterung, höchstens 4 Suchen). Als bestätigt gelten nur Suchtreffer (`web_search_tool_result`) und Zitate, nie URLs aus Code-Ausgaben oder Modelltext.
- **Reserve:** Der Kontext wächst je Suche und wird jedes Mal neu verrechnet. Gerechnet wird mit 40 000 Tokens je Suche (Annahme, bewusst hoch): rund 0.51 USD je Suchlauf beim Sammeln (zwei pro Lauf), 1.01 USD für die Recherche. Eine Fortsetzung nach `pause_turn` reserviert mehr (rund 2.64 USD, die zweite rund 4.28 USD), weil alle erlaubten Suchen als Input mitzählen. Bei knappem Restbudget stoppt die Recherche deshalb früher, das Teilergebnis bleibt. Nach dem Aufruf zählen die echten Kosten. Die Grenze ist so hart wie diese Annahme; Überschreitungen werden in `over_reserve` markiert. Bei Timeout oder API-Fehler bleibt die Reserve bis Monatsende stehen.
- **Preise Haiku 5.5:** 0.10/0.50 USD je Mio. Tokens, über 100 000 Prompt-Tokens (inkl. Cache) 0.50/2.50. Der Cache-Lesepreis für Haiku (0.1 × Input) ist geschätzt.
- **Kosten:** Jeder Aufruf wird vor dem Aufruf reserviert (`hub_idea_reserve`, Sperre, Monatssumme) und danach abgerechnet, auch bei Fehlern.
- **Ausarbeitung fortsetzen:** Bezahlte Teilergebnisse der Recherche bleiben bei Fristende, Budgetstopp und vorübergehenden Fehlern nach `pause_turn` (Timeout, 429, 529, 5xx, Netz) erhalten. Ablehnung und ungültige Anfrage (400) verwerfen sie, ebenso ein Neustart nach zwei Fehlversuchen. Die Detailseite eines Admins stösst höchstens jede Minute und höchstens fünfmal je Seitenaufruf neu an. Sonst übernimmt der tägliche Tick.

## Bekannte Lücken

- `lib/ideas/store.ts` (Supabase-Umsetzung) ist nur teilweise, die API-Routen und der Tick sind nur auf Rechte (401/403) getestet. Die Logik dahinter ist über `IdeaStore` und den Fake-Store getestet.
- Der Vorfilter läuft nach einer Pause des Laufs vollständig neu.
- Reicht die Zeit (270 s) nach dem Sammeln nicht fürs Verdichten, geht der Lauf erst mit dem nächsten täglichen Tick weiter.
- Die SQL-Funktionen sind nur als Text geprüft, nicht gegen eine Datenbank.
- Ändert jemand seine Bewertung im selben Moment, in dem die letzte Stimme den Entscheid auslöst, zählt der Entscheid mit der alten Note.
