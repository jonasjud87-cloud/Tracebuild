/** Typen der Automationen. Der Client importiert hier nur Typen. */
import type { z } from "zod";

export type FieldType = "text" | "textarea" | "email" | "date" | "select" | "customer";

export type FieldDef = {
  key: string;
  label: string;
  type: FieldType;
  required: boolean;
  max: number;
  options?: { value: string; label: string }[];
};

/** Geprüfte Eingaben: immer alle Felder, leere als "". */
export type AutomationInput = Record<string, string>;

/** Ergebnis eines Schritts: nur IDs oder Links, keine Personendaten. */
export type StepOutput = Record<string, string>;

/** `ki` ist nur vorgesehen. Der Runner lehnt solche Schritte ab, bis es ein Budget gibt. */
export type StepKind = "intern" | "extern" | "ki";

export type StepContext = { runId: string; userId: string; input: AutomationInput; store: AutomationStore };

export type StepDef = {
  key: string;
  label: string;
  kind: StepKind;
  /** Muss idempotent sein: Nach einem Abbruch kann derselbe Lauf den Schritt wiederholen. */
  run(ctx: StepContext): Promise<StepOutput>;
};

export type PreviewResult = { actions: string[]; warnings: string[] };

export type AutomationDef = {
  key: string;
  name: string;
  description: string;
  stage: "aktiv" | "geplant";
  /** Namen nötiger Env-Variablen, nie Werte. */
  requiredEnv: string[];
  fields: FieldDef[];
  schema: z.ZodType<AutomationInput>;
  title(input: AutomationInput): string;
  /** Liest höchstens, schreibt nie. Wirft AutomationError, wenn die Eingaben nicht ausführbar sind. */
  preview(input: AutomationInput, store: AutomationStore): Promise<PreviewResult>;
  steps: StepDef[];
};

export type AutomationStatus = "geplant" | "nicht_eingerichtet" | "bereit";
export type Env = Record<string, string | undefined>;

export type RunStatus = "laeuft" | "fertig" | "fehler";
export type StepState = { key: string; status: "offen" | "fertig" | "fehler"; finishedAt: string | null; error: string | null; output: StepOutput };

export type RunRow = {
  id: string;
  automation_key: string;
  title: string;
  status: RunStatus;
  input: AutomationInput;
  input_hash: string;
  steps: StepState[];
  error: string | null;
  lease_until: string | null;
  started_by: string | null;
  started_by_name: string | null;
  created_at: string;
  finished_at: string | null;
};

export type NewRun = Pick<RunRow, "automation_key" | "title" | "input" | "input_hash" | "steps" | "started_by" | "started_by_name"> & {
  idempotency_key: string;
  lease_id: string;
  lease_until: string;
};

export type RunPatch = Partial<Pick<RunRow, "status" | "input" | "steps" | "error" | "finished_at">> & { lease_id?: null; lease_until?: null };

export type NewCustomer = {
  run_id: string;
  name: string;
  contact_name: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  notes: string | null;
  created_by: string;
};
export type Customer = Pick<NewCustomer, "name" | "contact_name" | "email" | "phone" | "address"> & { id: string };
export type CustomerOption = { id: string; name: string };

export type NewContract = { run_id: string; customer_id: string; title: string; body: string; template_version: string; created_by: string };
export type ContractRow = { id: string; title: string; body: string; template_version: string; created_at: string };

export interface AutomationStore {
  /** null bei bereits vergebenem Idempotenz-Schlüssel. */
  insertRun(run: NewRun): Promise<RunRow | null>;
  runByKey(idempotencyKey: string): Promise<RunRow | null>;
  runById(id: string): Promise<RunRow | null>;
  listRuns(limit: number): Promise<RunRow[]>;
  /** Übernimmt einen fehlerhaften oder abgelaufenen Lauf in einem bedingten UPDATE, sonst null. */
  claimRun(id: string, leaseId: string, leaseUntil: string, now: string): Promise<RunRow | null>;
  /** Schreibt nur mit eigenem Lease. false: Der Lauf gehört jemand anderem. */
  saveRun(id: string, leaseId: string, patch: RunPatch): Promise<boolean>;
  /** Idempotent über run_id: liefert bei Wiederholung die bestehende ID. */
  insertCustomer(row: NewCustomer): Promise<string>;
  customerById(id: string): Promise<Customer | null>;
  listCustomers(): Promise<CustomerOption[]>;
  /** Idempotent über run_id: liefert bei Wiederholung die bestehende ID. */
  insertContract(row: NewContract): Promise<string>;
  contractById(id: string): Promise<ContractRow | null>;
}

// ── Antworten der API ───────────────────────────────────────────────────────

export type AutomationCard = {
  key: string;
  name: string;
  description: string;
  status: AutomationStatus;
  canRun: boolean;
  /** Nur für Admins. */
  fields?: FieldDef[];
  /** Nur für Admins: Namen, nie Werte. */
  missingEnv?: string[];
};

export type AutomationsOverview = { automations: AutomationCard[]; isAdmin: boolean };

export type PreviewView = PreviewResult & { title: string };

export type RunView = {
  id: string;
  automationName: string;
  title: string;
  status: RunStatus;
  error: string | null;
  steps: (StepState & { label: string })[];
  startedByName: string | null;
  createdAt: string;
  finishedAt: string | null;
  canResume: boolean;
};

export type ContractView = { id: string; title: string; body: string; templateVersion: string; createdAt: string };
