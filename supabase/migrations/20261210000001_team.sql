alter table comm_members add column if not exists department text check (department is null or char_length(department) <= 40);
alter table comm_members add column if not exists reports_to uuid references auth.users(id) on delete set null;
alter table comm_members drop constraint if exists comm_members_not_self_report;
alter table comm_members add constraint comm_members_not_self_report check (reports_to is null or reports_to <> user_id);
create index if not exists comm_members_reports_to_idx on comm_members (reports_to);
