create table if not exists hub_products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{0,48}$'),
  name text not null check (char_length(name) between 1 and 80),
  tagline text check (tagline is null or char_length(tagline) <= 160),
  description text check (description is null or char_length(description) <= 2000),
  phase text not null default 'entwicklung' check (phase in ('idee', 'entwicklung', 'beta', 'live', 'pausiert')),
  version text check (version is null or char_length(version) <= 30),
  metrics_source text check (metrics_source is null or metrics_source in ('architect')),
  app_url text,
  admin_url text,
  website_url text,
  sort int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists hub_product_milestones (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references hub_products(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  description text check (description is null or char_length(description) <= 400),
  status text not null default 'geplant' check (status in ('geplant', 'in_arbeit', 'erledigt')),
  due_date date,
  sort int not null default 0,
  done_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists hub_product_milestones_idx on hub_product_milestones (product_id, sort);

create table if not exists hub_product_releases (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references hub_products(id) on delete cascade,
  version text not null check (char_length(version) between 1 and 30),
  title text check (title is null or char_length(title) <= 120),
  notes text check (notes is null or char_length(notes) <= 4000),
  released_at date not null default current_date,
  created_at timestamptz not null default now()
);

create index if not exists hub_product_releases_idx on hub_product_releases (product_id, released_at desc);

create table if not exists hub_product_links (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references hub_products(id) on delete cascade,
  label text not null check (char_length(label) between 1 and 80),
  url text not null check (char_length(url) <= 300),
  kind text not null default 'other' check (kind in ('app', 'admin', 'website', 'repo', 'doc', 'other')),
  sort int not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists hub_product_links_idx on hub_product_links (product_id, sort);

create table if not exists hub_product_members (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references hub_products(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'Mitarbeit' check (char_length(role) between 1 and 60),
  created_at timestamptz not null default now(),
  unique (product_id, user_id)
);

alter table hub_products enable row level security;
alter table hub_product_milestones enable row level security;
alter table hub_product_releases enable row level security;
alter table hub_product_links enable row level security;
alter table hub_product_members enable row level security;

insert into hub_products (slug, name, tagline, description, phase, metrics_source, app_url, admin_url, sort)
values (
  'architect',
  'Tracebuild Architect',
  'KI-Prüfung von Bauplänen gegen Normen und Vorschriften',
  'Plattform zur automatischen Prüfung technischer Dokumente (Baupläne, Zeichnungen) gegen geltende Normen und Vorschriften. Startmarkt Schweiz.',
  'beta',
  'architect',
  '/dashboard',
  '/admin',
  0
)
on conflict (slug) do nothing;
