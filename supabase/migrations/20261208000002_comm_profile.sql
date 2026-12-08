alter table comm_members add column if not exists position text check (position is null or char_length(position) <= 60);
alter table comm_members add column if not exists bio text check (bio is null or char_length(bio) <= 300);
alter table comm_members add column if not exists availability text not null default 'available' check (availability in ('available', 'busy', 'away'));

alter table comm_messages add column if not exists pinned_at timestamptz;
alter table comm_messages add column if not exists pinned_by uuid references auth.users(id) on delete set null;

create index if not exists comm_messages_pinned_idx on comm_messages (conversation_id) where pinned_at is not null;

create table if not exists comm_stars (
  user_id uuid not null references auth.users(id) on delete cascade,
  message_id uuid not null references comm_messages(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, message_id)
);

alter table comm_stars enable row level security;

do $$
begin
  alter publication supabase_realtime add table comm_members;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;
