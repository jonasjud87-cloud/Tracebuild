/** Gerüst für Vertragsentwürfe: Überschriften, Kundendaten und Platzhalter, bewusst keine Klauseln. */
import type { Customer } from "./types";

export const TEMPLATE_VERSION = "platzhalter-1";
export const DRAFT_NOTICE = "ENTWURF – nicht rechtlich geprüft";

export type DraftInput = { title: string; scope: string; start: string };

const ph = (what: string) => `[Platzhalter: ${what}]`;
const swissDate = (iso: string) => iso.split("-").reverse().join(".");

export function renderDraft(customer: Customer, input: DraftInput): string {
  return [
    DRAFT_NOTICE,
    "",
    input.title,
    "",
    "1. Parteien",
    `Auftragnehmerin: ${ph("Firma, Adresse und Vertretung")}`,
    `Kunde: ${customer.name}`,
    `Adresse: ${customer.address || ph("Adresse")}`,
    `Kontaktperson: ${customer.contact_name || ph("Kontaktperson")}`,
    `E-Mail: ${customer.email || ph("E-Mail")}`,
    `Telefon: ${customer.phone || ph("Telefon")}`,
    "",
    "2. Leistungsumfang",
    input.scope || ph("Leistungsumfang"),
    "",
    "3. Laufzeit",
    `Beginn: ${input.start ? swissDate(input.start) : ph("Beginn")}`,
    `Dauer und Kündigung: ${ph("Dauer und Kündigung")}`,
    "",
    "4. Vergütung",
    ph("Vergütung und Zahlungsbedingungen"),
    "",
    "5. Haftung",
    ph("Haftung"),
    "",
    "6. Datenschutz",
    ph("Datenschutz"),
    "",
    "7. Anwendbares Recht und Gerichtsstand",
    ph("Anwendbares Recht und Gerichtsstand"),
    "",
    "8. Unterschriften",
    `Auftragnehmerin: ${ph("Ort, Datum, Name, Unterschrift")}`,
    `Kunde: ${ph("Ort, Datum, Name, Unterschrift")}`,
  ].join("\n");
}
