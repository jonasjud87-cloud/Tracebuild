-- Automationen im Unternehmens-Hub: Läufe, CRM-Kunden und Vertragsentwürfe. Additiv, mehrfach ausführbar.
-- NICHT automatisch ausführen. Keine Abhängigkeit von Produkte- oder Ideen-Tabellen.
--
-- Zugriff nur über die Service-Role in Server-Routen: RLS an, keine Policies, Rechte für anon und
-- authenticated explizit entzogen. hub_customers sind CRM-Kunden, nicht Architect-Mandanten (organizations).
--
-- Rückbau (bewusst auskommentiert, sonst löscht jeder Lauf die Daten):
--   DROP TABLE IF EXISTS hub_contracts;
--   DROP TABLE IF EXISTS hub_customers;
--   DROP TABLE IF EXISTS hub_automation_runs;

SET lock_timeout = '3s';

-- ── Läufe ────────────────────────────────────────────────────────────────────
create table if not exists hub_automation_runs (
  id uuid primary key default gen_random_uuid(),
  automation_key text not null check (char_length(automation_key) between 1 and 60),
  title text not null check (char_length(title) between 1 and 160),
  -- Ein Schlüssel je bestätigter Vorschau: verhindert die doppelte Ausführung.
  idempotency_key uuid not null unique,
  status text not null default 'laeuft' check (status in ('laeuft', 'fertig', 'fehler')),
  -- Nur für die Wiederaufnahme, nach Erfolg geleert.
  input jsonb not null default '{}',
  -- SHA-256 der Eingaben: derselbe Schlüssel mit anderen Eingaben wird abgelehnt.
  input_hash text not null check (input_hash ~ '^[0-9a-f]{64}$'),
  -- Je Schritt Status, Zeit, Fehler und IDs, keine Personendaten.
  steps jsonb not null default '[]',
  error text check (error is null or char_length(error) <= 300),
  lease_id uuid,
  lease_until timestamptz,
  started_by uuid references auth.users(id) on delete set null,
  started_by_name text check (started_by_name is null or char_length(started_by_name) <= 80),
  created_at timestamptz not null default now(),
  finished_at timestamptz
);

create index if not exists hub_automation_runs_created_idx on hub_automation_runs (created_at desc);

-- ── CRM-Kunden ───────────────────────────────────────────────────────────────
create table if not exists hub_customers (
  id uuid primary key default gen_random_uuid(),
  -- Unique: Eine Wiederaufnahme legt keinen zweiten Datensatz an.
  run_id uuid unique references hub_automation_runs(id) on delete set null,
  name text not null check (char_length(name) between 1 and 120),
  contact_name text check (contact_name is null or char_length(contact_name) <= 120),
  email text check (email is null or char_length(email) <= 200),
  phone text check (phone is null or char_length(phone) <= 40),
  address text check (address is null or char_length(address) <= 300),
  notes text check (notes is null or char_length(notes) <= 2000),
  -- Spätere Verknüpfung zum Architect-Mandanten, in Version 1 leer.
  organization_id uuid references organizations(id) on delete set null,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ── Vertragsentwürfe ─────────────────────────────────────────────────────────
create table if not exists hub_contracts (
  id uuid primary key default gen_random_uuid(),
  run_id uuid unique references hub_automation_runs(id) on delete set null,
  customer_id uuid not null references hub_customers(id) on delete restrict,
  title text not null check (char_length(title) between 1 and 160),
  body text not null check (char_length(body) between 1 and 20000),
  template_version text not null check (char_length(template_version) between 1 and 40),
  status text not null default 'entwurf' check (status in ('entwurf')),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists hub_contracts_customer_idx on hub_contracts (customer_id);

-- ── Rechte ───────────────────────────────────────────────────────────────────
alter table hub_automation_runs enable row level security;
alter table hub_customers enable row level security;
alter table hub_contracts enable row level security;

revoke all on table hub_automation_runs from anon, authenticated;
revoke all on table hub_customers from anon, authenticated;
revoke all on table hub_contracts from anon, authenticated;

grant select, insert, update, delete on table hub_automation_runs to service_role;
grant select, insert, update, delete on table hub_customers to service_role;
grant select, insert, update, delete on table hub_contracts to service_role;

RESET lock_timeout;

NOTIFY pgrst, 'reload schema';
