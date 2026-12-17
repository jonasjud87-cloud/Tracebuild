"use client";

import type { ReactNode } from "react";
import type { OverviewData } from "@/lib/admin-overview/types";
import AnalysesChart from "./AnalysesChart";
import BudgetDonut from "./BudgetDonut";
import { Card, CardError, CardSkeleton, type Resource } from "./CardFrame";
import Actions from "./Actions";
import Cockpit from "./Cockpit";
import { fetchEnvelope, useResource } from "./resource";
import LatestAnalysesTable from "./LatestAnalysesTable";
import NormWatchCard from "./NormWatchCard";
import SystemStatusCard, { type SystemStatusData } from "./SystemStatusCard";
import type { NormWatchOverview } from "@/lib/norm-watch/types";
import { resolveCurrency } from "./format";

const OVERVIEW_URL = "/api/v1/admin/overview";
const STATUS_URL = "/api/v1/admin/system-status";
const NORM_WATCH_URL = "/api/v1/admin/norm-watch";

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;
const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

function isOverview(d: unknown): d is OverviewData {
  if (!isObj(d) || !isObj(d.kpis) || !isObj(d.budget) || !isObj(d.currency)) return false;
  const k = d.kpis;
  const b = d.budget;
  if (!isObj(k.analyses30d) || !isNum(k.analyses30d.value)) return false;
  if (!isObj(k.activeOrgs) || !isNum(k.activeOrgs.value)) return false;
  if (!isObj(k.activeUsers) || !isNum(k.activeUsers.value)) return false;
  if (!isObj(k.cost) || !isNum(k.cost.valueUsd)) return false;
  if (!isNum(b.usedUsd) || !isNum(b.budgetUsd) || !isNum(b.orgsWithBudget)) return false;
  if (b.percent !== null && !isNum(b.percent)) return false;
  if (!Array.isArray(d.series) || !d.series.every(p => isObj(p) && typeof p.date === "string" && isNum(p.count))) return false;
  if (!Array.isArray(d.latest) || !d.latest.every(r => isObj(r) && typeof r.id === "string")) return false;
  if (d.unavailable !== undefined && !Array.isArray(d.unavailable)) return false;
  return true;
}

const loadOverview = async () => {
  const d = await fetchEnvelope<OverviewData>(OVERVIEW_URL, "Übersicht konnte nicht geladen werden.");
  if (!isOverview(d)) throw new Error("Unerwartete Antwort der Übersicht.");
  return d;
};

const loadStatus = () => fetchEnvelope<SystemStatusData>(STATUS_URL, "Systemstatus konnte nicht geladen werden.");

const loadNormWatch = () => fetchEnvelope<NormWatchOverview>(NORM_WATCH_URL, "Normabgleich konnte nicht geladen werden.");

function NoData() {
  return <p className="py-8 text-center text-sm text-[var(--tba-text-2,#46464a)]">Keine Daten verfügbar.</p>;
}

function PlaceholderCard({ title, state, retry, skeleton }: { title: string; state: Resource<unknown>; retry?: () => void; skeleton: ReactNode }) {
  return (
    <Card title={title}>
      {state.status === "error" ? retry ? <CardError message={state.message} onRetry={retry} /> : <NoData /> : skeleton}
    </Card>
  );
}

export default function OverviewDashboard() {
  const [overview, reloadOverview, overviewBusy] = useResource(loadOverview);
  const [status, reloadStatus, statusBusy] = useResource(loadStatus);
  const [normWatch, reloadNormWatch, normWatchBusy] = useResource(loadNormWatch);

  const loading = overviewBusy || statusBusy || normWatchBusy;
  const refresh = () => {
    if (loading) return;
    reloadOverview();
    reloadStatus();
    reloadNormWatch();
  };

  const data = overview.status === "ready" ? overview.data : null;
  const cur = resolveCurrency(data?.currency);
  const missing = new Set<string>(data && Array.isArray(data.unavailable) ? data.unavailable : []);
  const lacks = (...keys: string[]) => keys.some(k => missing.has(k));
  const noSeries = lacks("analyses");
  const noBudget = lacks("orgs", "analyses", "chat", "norms");
  const noLatest = lacks("latest");

  return (
    <div className="space-y-4">
      <Cockpit data={data} busy={loading} onRefresh={refresh} />

      <p className="sr-only" role="status" aria-live="polite">
        {loading ? "Daten werden geladen" : ""}
      </p>

      {overview.status === "error" && <CardError message={overview.message} onRetry={reloadOverview} />}

      <Actions />

      {data && (missing.size > 0 || data.truncated) && (
        <div className="tba-glass tba-glass--flat space-y-1 rounded-[var(--radius)] px-5 py-3 text-[15px] text-[var(--tba-text-2,#46464a)]">
          {missing.size > 0 && <p>Einige Kennzahlen konnten nicht geladen werden.</p>}
          {data.truncated && <p>Sehr viele Analysen: ältere Werte können ungenau sein.</p>}
        </div>
      )}

      <div className="tba-stagger tba-base-1 grid pt-2 grid-cols-1 items-start gap-4 min-[1101px]:grid-cols-3">
        <div className="min-w-0 min-[1101px]:col-span-2">
          {data && noSeries ? (
            <Card title="Analysen im Zeitverlauf"><NoData /></Card>
          ) : data ? (
            <AnalysesChart series={data.series} />
          ) : (
            <PlaceholderCard title="Analysen im Zeitverlauf" state={overview} skeleton={<CardSkeleton rows={1} height="h-[250px]" />} />
          )}
        </div>
        <div className="min-w-0">
          {data && noBudget ? (
            <Card title="Nutzung (Monat)"><NoData /></Card>
          ) : data ? (
            <BudgetDonut budget={data.budget} currency={cur} />
          ) : (
            <PlaceholderCard title="Nutzung (Monat)" state={overview} skeleton={<CardSkeleton rows={1} height="h-[250px]" />} />
          )}
        </div>
      </div>

      <div className="tba-stagger tba-base-2 grid grid-cols-1 gap-4 min-[1101px]:grid-cols-3">
        <div className="min-w-0 min-[1101px]:col-span-2">
          {data && noLatest ? (
            <Card title="Letzte Analysen"><NoData /></Card>
          ) : data ? (
            <LatestAnalysesTable rows={data.latest} />
          ) : (
            <PlaceholderCard title="Letzte Analysen" state={overview} skeleton={<CardSkeleton rows={4} />} />
          )}
        </div>
        <div className="min-w-0">
          {status.status === "ready" ? (
            <SystemStatusCard data={status.data} />
          ) : (
            <PlaceholderCard title="Systemstatus" state={status} retry={reloadStatus} skeleton={<CardSkeleton rows={4} />} />
          )}
        </div>
      </div>

      <div className="tba-stagger tba-base-2 pt-2">
        <NormWatchCard state={normWatch} retry={reloadNormWatch} />
      </div>
    </div>
  );
}
