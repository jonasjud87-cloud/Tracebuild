/** Supabase-Umsetzung von AutomationStore. Nur serverseitig mit der Service-Role, Rechte prüft die Route. */
import type { SupabaseClient } from "@supabase/supabase-js";
import { fetchAllRows } from "@/lib/ideas/paging";
import type { AutomationStore, ContractRow, Customer, CustomerOption, RunRow } from "./types";

const RUN_COLUMNS = "id, automation_key, title, status, input, input_hash, steps, error, lease_until, started_by, started_by_name, created_at, finished_at";
const DUPLICATE = "23505";

type DbError = { message: string; code?: string } | null;

function check(error: DbError): void {
  if (error) throw new Error(error.message);
}

export function supabaseAutomationStore(admin: SupabaseClient): AutomationStore {
  const run = async (column: "id" | "idempotency_key", value: string) => {
    const { data, error } = await admin.from("hub_automation_runs").select(RUN_COLUMNS).eq(column, value).maybeSingle();
    check(error);
    return data as RunRow | null;
  };
  const insertOnce = async (table: "hub_customers" | "hub_contracts", row: { run_id: string }): Promise<string> => {
    const { data, error } = await admin.from(table).insert(row).select("id").single();
    if (error?.code !== DUPLICATE) {
      check(error);
      return (data as { id: string }).id;
    }
    const prev = await admin.from(table).select("id").eq("run_id", row.run_id).single();
    check(prev.error);
    return (prev.data as { id: string }).id;
  };

  return {
    async insertRun(row) {
      const { data, error } = await admin.from("hub_automation_runs").insert(row).select(RUN_COLUMNS).single();
      if (error?.code === DUPLICATE) return null;
      check(error);
      return data as RunRow;
    },
    runByKey: (key) => run("idempotency_key", key),
    runById: (id) => run("id", id),
    async listRuns(limit) {
      const { data, error } = await admin.from("hub_automation_runs").select(RUN_COLUMNS).order("created_at", { ascending: false }).limit(limit);
      check(error);
      return (data ?? []) as RunRow[];
    },
    async claimRun(id, leaseId, leaseUntil, now) {
      const { data, error } = await admin
        .from("hub_automation_runs")
        .update({ status: "laeuft", error: null, finished_at: null, lease_id: leaseId, lease_until: leaseUntil })
        .eq("id", id)
        .or(`status.eq.fehler,and(status.eq.laeuft,lease_until.lt.${now})`)
        .select(RUN_COLUMNS)
        .maybeSingle();
      check(error);
      return data as RunRow | null;
    },
    async saveRun(id, leaseId, patch) {
      const { data, error } = await admin.from("hub_automation_runs").update(patch).eq("id", id).eq("lease_id", leaseId).select("id");
      check(error);
      return (data ?? []).length > 0;
    },
    insertCustomer: (row) => insertOnce("hub_customers", row),
    async customerById(id) {
      const { data, error } = await admin.from("hub_customers").select("id, name, contact_name, email, phone, address").eq("id", id).maybeSingle();
      check(error);
      return data as Customer | null;
    },
    listCustomers: () => fetchAllRows<CustomerOption>((from, to) => admin.from("hub_customers").select("id, name").order("name").order("id").range(from, to)),
    insertContract: (row) => insertOnce("hub_contracts", row),
    async contractById(id) {
      const { data, error } = await admin.from("hub_contracts").select("id, title, body, template_version, created_at").eq("id", id).maybeSingle();
      check(error);
      return data as ContractRow | null;
    },
  };
}
