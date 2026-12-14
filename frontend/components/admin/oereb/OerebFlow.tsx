"use client";

import Link from "next/link";
import type { FlowSummary } from "./oereb-summary";
import type { OerebTab } from "./oereb-tabs";

interface Props {
  summary: FlowSummary;
  mappingCount: number | null;
  onGo: (tab: OerebTab) => void;
}

interface Step {
  title: string;
  text: string;
  figure: string;
  metric: string;
  action?: { label: string; tab: OerebTab };
}

const LINK = "text-sm font-semibold text-[#151414] underline underline-offset-2 hover:text-[#46464a]";

export default function OerebFlow({ summary, mappingCount, onGo }: Props) {
  const steps: Step[] = [
    {
      title: "Auszug holen",
      text: "Beim Anlegen oder Aktualisieren eines Projekts ruft Tracebuild den ÖREB-Auszug des Grundstücks beim Kanton ab.",
      figure: `${summary.cantonsActive}/${summary.cantonsTotal}`,
      metric: "Kantone aktiv",
    },
    {
      title: "Dokumente filtern",
      text: "Regeln ohne KI wählen aus den verlinkten Dokumenten die Reglemente aus und lassen Beschlüsse, Pläne und Briefe weg.",
      figure: "",
      metric: "Regeln je Kanton",
      action: { label: "Regeln", tab: "regeln" },
    },
    {
      title: "Als Norm speichern",
      text: "Gewählte Reglemente werden gelesen und als Norm der Gemeinde gespeichert. Unsichere Fälle brauchen deinen Entscheid.",
      figure: String(summary.imported),
      metric: "importiert",
      action: { label: "Dokumente", tab: "dokumente" },
    },
    {
      title: "Themen verknüpfen",
      text: "Themen des Auszugs werden mit Normen verknüpft. Passt keine Norm zu einem betroffenen Thema, entsteht eine Lücke.",
      figure: mappingCount === null ? "" : String(mappingCount),
      metric: "aktive Zuordnungen",
      action: { label: "Zuordnung", tab: "zuordnung" },
    },
    {
      title: "Analyse",
      text: "Jede dem Projekt zugewiesene Norm wird geprüft: Bund, Kanton, Gemeinde und die Unternehmensnormen der Organisation.",
      figure: "",
      metric: "Prüfung im Projekt",
    },
  ];

  return (
    <section aria-label="Ablauf" className="rounded-[24px] border border-[rgba(21,20,20,0.08)] bg-white p-5">
      <ol className="tba-flow">
        {steps.map((step, index) => (
          <li key={step.title}>
            <span aria-hidden="true" className="tba-flow__no">{index + 1}</span>
            <span className="text-[15px] font-bold text-[#151414]">{step.title}</span>
            <span className="mt-1 flex min-h-[32px] items-baseline gap-1.5 text-sm text-[#46464a]">
              {step.figure && <strong className="text-2xl font-extrabold tabular-nums text-[#151414]">{step.figure}</strong>}
              {step.metric}
            </span>
            {step.action ? (
              <button type="button" onClick={() => onGo(step.action!.tab)} className={`${LINK} mt-1`}>{step.action.label}</button>
            ) : index === steps.length - 1 ? (
              <Link href="/admin/norms#bibliothek" className={`${LINK} mt-1`}>Bibliothek</Link>
            ) : null}
          </li>
        ))}
      </ol>
      <details className="mt-4 border-t border-[rgba(21,20,20,.08)] pt-3">
        <summary className="cursor-pointer text-sm font-semibold text-[#46464a] hover:text-[#151414]">Was passiert in den Schritten?</summary>
        <ol className="mt-3 max-w-3xl list-decimal space-y-2 pl-5 text-sm leading-relaxed text-[#46464a]">
          {steps.map((step) => (
            <li key={step.title}><strong className="text-[#151414]">{step.title}:</strong> {step.text}</li>
          ))}
        </ol>
      </details>
    </section>
  );
}
