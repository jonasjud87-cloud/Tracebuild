/** Echte Abhängigkeiten für Lauf und Ausarbeitung. Nur serverseitig. */
import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { anthropic } from "@/lib/anthropic";
import type { ElaborateDeps } from "./elaborate";
import type { ModelDeps } from "./model";
import type { RunDeps } from "./run";
import { supabaseIdeaStore, supabaseLedger } from "./store";

export function createIdeaDeps(admin: SupabaseClient): RunDeps & ElaborateDeps {
  const model: ModelDeps = { client: anthropic, ledger: supabaseLedger(admin), nowMs: () => Date.now() };
  return {
    store: supabaseIdeaStore(admin),
    model,
    sources: {
      fetchFn: (input, init) => fetch(input, { ...init, cache: "no-store" }),
      now: () => new Date(),
      env: { REDDIT_CLIENT_ID: process.env.REDDIT_CLIENT_ID, REDDIT_CLIENT_SECRET: process.env.REDDIT_CLIENT_SECRET },
    },
    nowMs: () => Date.now(),
    newId: () => randomUUID(),
  };
}
