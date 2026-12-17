-- Ideen-Radar: Signale, Ideen, blinde Bewertung, Ausarbeitung und Kosten. Additiv, mehrfach ausführbar.
-- NICHT automatisch ausführen. Setzt 20261209000001_products.sql voraus (hub_products).
--
-- Zugriff nur über die Service-Role in Server-Routen: RLS an, keine Policies, Rechte für anon und
-- authenticated explizit entzogen. Keine Spalten für Autoren oder Benutzernamen aus Fremdquellen.
--
-- Rückbau (bewusst auskommentiert, sonst löscht jeder Lauf die Daten):
--   DROP FUNCTION IF EXISTS public.hub_idea_request_elaboration(uuid, uuid);
--   DROP FUNCTION IF EXISTS public.hub_idea_reserve(text, text, numeric, uuid, uuid);
--   DROP TABLE IF EXISTS hub_idea_ai_calls;
--   DROP TABLE IF EXISTS hub_idea_plans;
--   DROP TABLE IF EXISTS hub_idea_ratings;
--   DROP TABLE IF EXISTS hub_idea_evidence;
--   DROP TABLE IF EXISTS hub_ideas;
--   DROP TABLE IF EXISTS hub_idea_signals;
--   DROP TABLE IF EXISTS hub_idea_runs;
--   DROP TABLE IF EXISTS hub_idea_settings;

SET lock_timeout = '3s';

-- ── Einstellungen (genau eine Zeile) ─────────────────────────────────────────
create table if not exists hub_idea_settings (
  id boolean primary key default true check (id),
  profile_text text check (profile_text is null or char_length(profile_text) <= 4000),
  keywords text[] not null default '{}',
  subreddits text[] not null default '{}',
  se_sites text[] not null default '{stackoverflow,softwareengineering}',
  sources jsonb not null default '{"hn":true,"reddit":true,"stackexchange":true,"gnews":true,"websearch":true}',
  high_threshold numeric(3,1) not null default 8 check (high_threshold between 1 and 10),
  low_threshold numeric(3,1) not null default 4 check (low_threshold between 1 and 10),
  auto_elaborate boolean not null default false,
  -- NULL = kein Budget: keine KI-Schritte.
  monthly_budget_usd numeric(10,2) check (monthly_budget_usd is null or monthly_budget_usd >= 0),
  ideas_per_run int not null default 10 check (ideas_per_run between 1 and 20),
  updated_at timestamptz,
  updated_by uuid,
  check (low_threshold < high_threshold)
);

insert into hub_idea_settings (id, profile_text, keywords)
values (
  true,
  'Tracebuild sucht Geschäftsideen für die Schweiz und den Weltmarkt. B2B und B2C, alle Branchen. '
  || 'Software, Daten und KI, bevorzugt mit Bezug zu Bau, Immobilien, KMU-Prozessen und Verwaltung. '
  || 'Gesucht sind echte, wiederkehrende Probleme mit zahlungsbereiter Zielgruppe.',
  '{"KMU Software","Bauwesen Digitalisierung","Immobilien Verwaltung","Behörden Prozesse","Buchhaltung KMU"}'
)
on conflict (id) do nothing;

-- ── Läufe ────────────────────────────────────────────────────────────────────
create table if not exists hub_idea_runs (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('cron', 'manuell')),
  week_start date not null,
  stage text not null default 'sammeln' check (stage in ('sammeln', 'vorfiltern', 'verdichten', 'fertig')),
  status text not null default 'laeuft' check (status in ('laeuft', 'fertig', 'fehler')),
  lease_id uuid,
  lease_until timestamptz,
  counts jsonb not null default '{}',
  note text check (note is null or char_length(note) <= 200),
  error text check (error is null or char_length(error) <= 500),
  started_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  finished_at timestamptz
);

-- Höchstens ein laufender Lauf, höchstens ein Cron-Lauf je Woche.
create unique index if not exists hub_idea_runs_one_active on hub_idea_runs ((true)) where status = 'laeuft';
create unique index if not exists hub_idea_runs_cron_week on hub_idea_runs (week_start) where kind = 'cron';

-- ── Signale (ohne Autor, Löschfrist 90 Tage im Code) ────────────────────────
create table if not exists hub_idea_signals (
  id uuid primary key default gen_random_uuid(),
  run_id uuid references hub_idea_runs(id) on delete set null,
  source text not null check (source in ('hn', 'reddit', 'stackexchange', 'gnews', 'websearch')),
  url text not null check (char_length(url) <= 500),
  url_key text not null unique,
  title text not null check (char_length(title) <= 300),
  snippet text check (snippet is null or char_length(snippet) <= 500),
  points int,
  comments int,
  published_at timestamptz,
  seen_count int not null default 1,
  prefilter text check (prefilter in ('behalten', 'verworfen') or prefilter is null),
  prefilter_reason text check (prefilter_reason is null or char_length(prefilter_reason) <= 160),
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);

create index if not exists hub_idea_signals_run_idx on hub_idea_signals (run_id, prefilter);
create index if not exists hub_idea_signals_seen_idx on hub_idea_signals (last_seen_at);

-- ── Ideen ────────────────────────────────────────────────────────────────────
create table if not exists hub_ideas (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 120),
  summary text check (summary is null or char_length(summary) <= 1200),
  target_group text check (target_group is null or char_length(target_group) <= 300),
  why_now text check (why_now is null or char_length(why_now) <= 600),
  segment text check (segment in ('b2b', 'b2c', 'beide')),
  region text check (region in ('ch', 'dach', 'international')),
  ai_assessment jsonb not null default '{}',
  title_key text not null,
  status text not null default 'neu' check (status in ('neu', 'backlog', 'bereit_zur_ausarbeitung', 'ausarbeitung', 'plan_fertig', 'uebernommen', 'archiviert')),
  round int not null default 1,
  mentions int not null default 0,
  first_run_id uuid references hub_idea_runs(id) on delete set null,
  last_run_id uuid references hub_idea_runs(id) on delete set null,
  revived_at timestamptz,
  routed_at timestamptz,
  routed_reason text check (routed_reason in ('joker', 'hoch', 'tief', 'mittel') or routed_reason is null),
  archive_note text check (archive_note is null or char_length(archive_note) <= 2000),
  product_id uuid references hub_products(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists hub_ideas_status_idx on hub_ideas (status, created_at desc);
create unique index if not exists hub_ideas_product_idx on hub_ideas (product_id) where product_id is not null;

-- ── Belege ───────────────────────────────────────────────────────────────────
create table if not exists hub_idea_evidence (
  id uuid primary key default gen_random_uuid(),
  idea_id uuid not null references hub_ideas(id) on delete cascade,
  run_id uuid references hub_idea_runs(id) on delete set null,
  source text not null check (source in ('hn', 'reddit', 'stackexchange', 'gnews', 'websearch')),
  url text not null check (char_length(url) <= 500),
  title text not null check (char_length(title) <= 300),
  mentions int not null default 1,
  created_at timestamptz not null default now(),
  unique (idea_id, url)
);

-- ── Bewertungen: eine Stimme je Person und Runde ────────────────────────────
create table if not exists hub_idea_ratings (
  id uuid primary key default gen_random_uuid(),
  idea_id uuid not null references hub_ideas(id) on delete cascade,
  round int not null,
  person_key text not null check (person_key ~ '^[a-z]{2,20}$'),
  user_id uuid references auth.users(id) on delete set null,
  problem smallint not null check (problem between 1 and 10),
  markt smallint not null check (markt between 1 and 10),
  machbarkeit smallint not null check (machbarkeit between 1 and 10),
  comment text check (comment is null or char_length(comment) <= 1000),
  joker boolean not null default false,
  joker_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (idea_id, round, person_key)
);

create index if not exists hub_idea_ratings_joker_idx on hub_idea_ratings (person_key, joker_at) where joker;

-- ── Ausarbeitung ─────────────────────────────────────────────────────────────
create table if not exists hub_idea_plans (
  id uuid primary key default gen_random_uuid(),
  idea_id uuid not null unique references hub_ideas(id) on delete cascade,
  stage text not null default 'recherche' check (stage in ('recherche', 'plan', 'fertig', 'fehler')),
  research_text text check (research_text is null or char_length(research_text) <= 60000),
  research_urls text[] not null default '{}',
  -- Bezahltes Teilergebnis der Recherche nach pause_turn: {system, user, contentJson, pauses}.
  research_partial jsonb,
  plan jsonb,
  error text check (error is null or char_length(error) <= 500),
  attempts int not null default 0,
  lease_id uuid,
  lease_until timestamptz,
  requested_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ── Modellaufrufe: Reserve vor dem Aufruf, echte Kosten danach ───────────────
-- Bleibt die Abrechnung aus (Absturz), zählt die Reserve weiter: Die Grenze hält im Zweifel zu früh.
create table if not exists hub_idea_ai_calls (
  id uuid primary key default gen_random_uuid(),
  run_id uuid references hub_idea_runs(id) on delete set null,
  idea_id uuid references hub_ideas(id) on delete set null,
  kind text not null check (kind in ('websuche', 'vorfilter', 'verdichten', 'recherche', 'plan')),
  model text not null,
  reserved_usd numeric(10,4) not null,
  cost_usd numeric(10,4),
  input_tokens int,
  output_tokens int,
  cache_read_tokens int,
  cache_write_tokens int,
  web_search_requests int not null default 0,
  stop_reason text,
  -- Echte Kosten über der Reserve: Obergrenze war zu tief geschätzt.
  over_reserve boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists hub_idea_ai_calls_created_idx on hub_idea_ai_calls (created_at);

-- ── Rechte ───────────────────────────────────────────────────────────────────
alter table hub_idea_settings enable row level security;
alter table hub_idea_runs enable row level security;
alter table hub_idea_signals enable row level security;
alter table hub_ideas enable row level security;
alter table hub_idea_evidence enable row level security;
alter table hub_idea_ratings enable row level security;
alter table hub_idea_plans enable row level security;
alter table hub_idea_ai_calls enable row level security;

revoke all on table hub_idea_settings from anon, authenticated;
revoke all on table hub_idea_runs from anon, authenticated;
revoke all on table hub_idea_signals from anon, authenticated;
revoke all on table hub_ideas from anon, authenticated;
revoke all on table hub_idea_evidence from anon, authenticated;
revoke all on table hub_idea_ratings from anon, authenticated;
revoke all on table hub_idea_plans from anon, authenticated;
revoke all on table hub_idea_ai_calls from anon, authenticated;

grant select, insert, update, delete on table hub_idea_settings to service_role;
grant select, insert, update, delete on table hub_idea_runs to service_role;
grant select, insert, update, delete on table hub_idea_signals to service_role;
grant select, insert, update, delete on table hub_ideas to service_role;
grant select, insert, update, delete on table hub_idea_evidence to service_role;
grant select, insert, update, delete on table hub_idea_ratings to service_role;
grant select, insert, update, delete on table hub_idea_plans to service_role;
grant select, insert, update, delete on table hub_idea_ai_calls to service_role;

-- ── Budget: harte Monatsgrenze (Europe/Zurich) ───────────────────────────────
CREATE OR REPLACE FUNCTION public.hub_idea_reserve(
  p_kind text, p_model text, p_reserve_usd numeric, p_run_id uuid, p_idea_id uuid
) RETURNS jsonb
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_budget numeric;
  v_spent numeric;
  v_id uuid;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('hub_idea_budget'));

  SELECT s.monthly_budget_usd INTO v_budget FROM public.hub_idea_settings s WHERE s.id;
  IF v_budget IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'kein_budget');
  END IF;

  SELECT COALESCE(sum(COALESCE(c.cost_usd, c.reserved_usd)), 0) INTO v_spent FROM public.hub_idea_ai_calls c
    WHERE c.created_at >= date_trunc('month', now() AT TIME ZONE 'Europe/Zurich') AT TIME ZONE 'Europe/Zurich';
  IF v_spent + p_reserve_usd > v_budget THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'monatsbudget', 'spent', v_spent);
  END IF;

  INSERT INTO public.hub_idea_ai_calls (run_id, idea_id, kind, model, reserved_usd)
    VALUES (p_run_id, p_idea_id, p_kind, p_model, p_reserve_usd)
    RETURNING id INTO v_id;
  RETURN jsonb_build_object('ok', true, 'call_id', v_id);
END;
$$;
REVOKE ALL ON FUNCTION public.hub_idea_reserve(text, text, numeric, uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.hub_idea_reserve(text, text, numeric, uuid, uuid) TO service_role;

-- ── Ausarbeitung anfordern: Status und Plan in einer Transaktion ─────────────
CREATE OR REPLACE FUNCTION public.hub_idea_request_elaboration(p_idea_id uuid, p_user_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  -- Sperrt die Zeile: Von zwei gleichzeitigen Anforderungen gewinnt genau eine.
  UPDATE public.hub_ideas SET status = 'ausarbeitung', updated_at = now()
    WHERE id = p_idea_id AND status = 'bereit_zur_ausarbeitung';
  IF NOT FOUND THEN
    RETURN false;
  END IF;

  -- Nach Fehler oder fertigem Onepager von vorn, sonst mit dem bezahlten Stand weiter.
  INSERT INTO public.hub_idea_plans AS p (idea_id, requested_by) VALUES (p_idea_id, p_user_id)
  ON CONFLICT (idea_id) DO UPDATE SET
    stage = CASE WHEN p.stage IN ('fehler', 'fertig') THEN 'recherche' ELSE p.stage END,
    research_text = CASE WHEN p.stage IN ('fehler', 'fertig') THEN NULL ELSE p.research_text END,
    research_urls = CASE WHEN p.stage IN ('fehler', 'fertig') THEN '{}'::text[] ELSE p.research_urls END,
    research_partial = CASE WHEN p.stage IN ('fehler', 'fertig') THEN NULL ELSE p.research_partial END,
    plan = CASE WHEN p.stage IN ('fehler', 'fertig') THEN NULL ELSE p.plan END,
    error = NULL,
    attempts = 0,
    requested_by = excluded.requested_by,
    updated_at = now();
  RETURN true;
END;
$$;
REVOKE ALL ON FUNCTION public.hub_idea_request_elaboration(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.hub_idea_request_elaboration(uuid, uuid) TO service_role;

RESET lock_timeout;

NOTIFY pgrst, 'reload schema';
