create table if not exists comm_members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  name text not null default '',
  color text not null default '#cbbfae',
  last_seen_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists comm_conversations (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('dm', 'group')),
  title text check (title is null or char_length(title) between 1 and 80),
  description text check (description is null or char_length(description) <= 300),
  dm_key text unique,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  last_message_at timestamptz not null default now(),
  last_message_preview text
);

create table if not exists comm_participants (
  conversation_id uuid not null references comm_conversations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('admin', 'member')),
  joined_at timestamptz not null default now(),
  last_read_at timestamptz not null default now(),
  muted boolean not null default false,
  pinned boolean not null default false,
  primary key (conversation_id, user_id)
);

create index if not exists comm_participants_user_idx on comm_participants (user_id);

create table if not exists comm_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references comm_conversations(id) on delete cascade,
  sender_id uuid references auth.users(id) on delete set null,
  kind text not null default 'text' check (kind in ('text', 'poll', 'system')),
  body text not null default '' check (char_length(body) <= 4000),
  reply_to uuid references comm_messages(id) on delete set null,
  edited_at timestamptz,
  deleted_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists comm_messages_conv_idx on comm_messages (conversation_id, created_at desc);

create table if not exists comm_attachments (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references comm_messages(id) on delete cascade,
  conversation_id uuid not null references comm_conversations(id) on delete cascade,
  path text not null,
  name text not null,
  mime text not null default 'application/octet-stream',
  size bigint not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists comm_attachments_message_idx on comm_attachments (message_id);

create table if not exists comm_reactions (
  message_id uuid not null references comm_messages(id) on delete cascade,
  conversation_id uuid not null references comm_conversations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  emoji text not null check (char_length(emoji) between 1 and 16),
  created_at timestamptz not null default now(),
  primary key (message_id, user_id, emoji)
);

create table if not exists comm_polls (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null unique references comm_messages(id) on delete cascade,
  conversation_id uuid not null references comm_conversations(id) on delete cascade,
  question text not null check (char_length(question) between 1 and 200),
  multiple boolean not null default false,
  anonymous boolean not null default false,
  closed boolean not null default false,
  closes_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists comm_poll_options (
  id uuid primary key default gen_random_uuid(),
  poll_id uuid not null references comm_polls(id) on delete cascade,
  conversation_id uuid not null references comm_conversations(id) on delete cascade,
  label text not null check (char_length(label) between 1 and 100),
  position int not null default 0
);

create index if not exists comm_poll_options_poll_idx on comm_poll_options (poll_id, position);

create table if not exists comm_poll_votes (
  poll_id uuid not null references comm_polls(id) on delete cascade,
  option_id uuid not null references comm_poll_options(id) on delete cascade,
  conversation_id uuid not null references comm_conversations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (option_id, user_id)
);

create index if not exists comm_poll_votes_poll_idx on comm_poll_votes (poll_id);

create or replace function comm_is_member(conv uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from comm_participants p
    where p.conversation_id = conv and p.user_id = auth.uid()
  )
$$;

create or replace function comm_is_team()
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (select 1 from comm_members m where m.user_id = auth.uid())
$$;

create or replace function comm_unread_counts(p_user uuid)
returns table (conversation_id uuid, unread bigint)
language sql
security definer
stable
set search_path = public
as $$
  select p.conversation_id, count(m.id)
  from comm_participants p
  left join comm_messages m
    on m.conversation_id = p.conversation_id
   and m.created_at > p.last_read_at
   and m.deleted_at is null
   and m.kind <> 'system'
   and (m.sender_id is distinct from p_user)
  where p.user_id = p_user
  group by p.conversation_id
$$;

revoke all on function comm_unread_counts(uuid) from public, anon, authenticated;

alter table comm_members enable row level security;
alter table comm_conversations enable row level security;
alter table comm_participants enable row level security;
alter table comm_messages enable row level security;
alter table comm_attachments enable row level security;
alter table comm_reactions enable row level security;
alter table comm_polls enable row level security;
alter table comm_poll_options enable row level security;
alter table comm_poll_votes enable row level security;

drop policy if exists comm_members_select on comm_members;
create policy comm_members_select on comm_members for select to authenticated using (comm_is_team());

drop policy if exists comm_conversations_select on comm_conversations;
create policy comm_conversations_select on comm_conversations for select to authenticated using (comm_is_member(id));

drop policy if exists comm_participants_select on comm_participants;
create policy comm_participants_select on comm_participants for select to authenticated using (comm_is_member(conversation_id));

drop policy if exists comm_messages_select on comm_messages;
create policy comm_messages_select on comm_messages for select to authenticated using (comm_is_member(conversation_id));

drop policy if exists comm_attachments_select on comm_attachments;
create policy comm_attachments_select on comm_attachments for select to authenticated using (comm_is_member(conversation_id));

drop policy if exists comm_reactions_select on comm_reactions;
create policy comm_reactions_select on comm_reactions for select to authenticated using (comm_is_member(conversation_id));

drop policy if exists comm_polls_select on comm_polls;
create policy comm_polls_select on comm_polls for select to authenticated using (comm_is_member(conversation_id));

drop policy if exists comm_poll_options_select on comm_poll_options;
create policy comm_poll_options_select on comm_poll_options for select to authenticated using (comm_is_member(conversation_id));

drop policy if exists comm_poll_votes_select on comm_poll_votes;
create policy comm_poll_votes_select on comm_poll_votes for select to authenticated using (comm_is_member(conversation_id));

alter table comm_reactions replica identity full;
alter table comm_poll_votes replica identity full;
alter table comm_participants replica identity full;

do $$
declare
  t text;
begin
  foreach t in array array['comm_conversations', 'comm_participants', 'comm_messages', 'comm_attachments', 'comm_reactions', 'comm_poll_votes', 'comm_polls']
  loop
    begin
      execute format('alter publication supabase_realtime add table %I', t);
    exception
      when duplicate_object then null;
      when undefined_object then null;
    end;
  end loop;
end $$;

insert into storage.buckets (id, name, public)
values ('comm-files', 'comm-files', false)
on conflict (id) do nothing;
