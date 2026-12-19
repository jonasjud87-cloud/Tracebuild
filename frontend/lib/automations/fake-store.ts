/** Speicher-Attrappe von AutomationStore für Tests. Bedingung und Schreiben laufen ohne await dazwischen, wie in einem UPDATE. */
import type { AutomationStore, ContractRow, Customer, NewContract, NewCustomer, RunRow } from "./types";

type DbRun = RunRow & { idempotency_key: string; lease_id: string | null };

export function fakeStore() {
  const db = { runs: [] as DbRun[], customers: [] as (NewCustomer & { id: string })[], contracts: [] as (NewContract & { id: string })[], writes: 0 };
  const copy = <T>(v: T | undefined): T | null => (v === undefined ? null : structuredClone(v));
  const insertOnce = <T extends { run_id: string }>(rows: (T & { id: string })[], row: T): string => {
    const prev = rows.find((r) => r.run_id === row.run_id);
    if (prev) return prev.id;
    db.writes++;
    const id = crypto.randomUUID();
    rows.push({ ...row, id });
    return id;
  };

  const store: AutomationStore = {
    async insertRun(row) {
      if (db.runs.some((r) => r.idempotency_key === row.idempotency_key)) return null;
      db.writes++;
      const run: DbRun = { ...structuredClone(row), id: crypto.randomUUID(), status: "laeuft", error: null, created_at: new Date(0).toISOString(), finished_at: null };
      db.runs.push(run);
      return copy(run);
    },
    runByKey: async (key) => copy(db.runs.find((r) => r.idempotency_key === key)),
    runById: async (id) => copy(db.runs.find((r) => r.id === id)),
    listRuns: async (limit) => structuredClone(db.runs.slice(-limit).reverse()),
    async claimRun(id, leaseId, leaseUntil, now) {
      const run = db.runs.find((r) => r.id === id);
      const free = run && (run.status === "fehler" || (run.status === "laeuft" && run.lease_until !== null && run.lease_until < now));
      if (!free) return null;
      db.writes++;
      Object.assign(run, { status: "laeuft", error: null, finished_at: null, lease_id: leaseId, lease_until: leaseUntil });
      return copy(run);
    },
    async saveRun(id, leaseId, patch) {
      const run = db.runs.find((r) => r.id === id && r.lease_id === leaseId);
      if (!run) return false;
      db.writes++;
      Object.assign(run, structuredClone(patch));
      return true;
    },
    insertCustomer: async (row) => insertOnce(db.customers, row),
    customerById: async (id): Promise<Customer | null> => copy(db.customers.find((c) => c.id === id)),
    listCustomers: async () => db.customers.map(({ id, name }) => ({ id, name })),
    insertContract: async (row) => insertOnce(db.contracts, row),
    async contractById(id): Promise<ContractRow | null> {
      const c = db.contracts.find((x) => x.id === id);
      return c ? { id: c.id, title: c.title, body: c.body, template_version: c.template_version, created_at: new Date(0).toISOString() } : null;
    },
  };
  return { store, db };
}
