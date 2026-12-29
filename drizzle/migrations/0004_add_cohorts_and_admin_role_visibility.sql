create table public.cohorts (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  description text not null,
  starts_at timestamptz not null,
  ends_at timestamptz,
  capacity integer not null default 30,
  published boolean not null default true,
  created_at timestamptz not null default now()
);
grant select on public.cohorts to authenticated;
grant all on public.cohorts to service_role;
alter table public.cohorts enable row level security;
create policy "Members read cohorts" on public.cohorts for select to authenticated using (published = true or (select public.has_role((select auth.uid()), 'admin')));

create table public.cohort_members (
  id uuid primary key default gen_random_uuid(),
  cohort_id uuid not null references public.cohorts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  joined_at timestamptz not null default now(),
  unique(cohort_id, user_id)
);
grant select, insert, delete on public.cohort_members to authenticated;
grant all on public.cohort_members to service_role;
alter table public.cohort_members enable row level security;
create index cohort_members_user_idx on public.cohort_members(user_id);
create index cohort_members_cohort_idx on public.cohort_members(cohort_id);
create policy "Members read cohort membership" on public.cohort_members for select to authenticated using (user_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));
create policy "Learners join cohorts" on public.cohort_members for insert to authenticated with check (user_id = (select auth.uid()) and exists (select 1 from public.cohorts c where c.id = cohort_id and c.published = true));
create policy "Learners leave cohorts" on public.cohort_members for delete to authenticated using (user_id = (select auth.uid()));

insert into public.cohorts (slug, name, description, starts_at, ends_at, capacity) values
('product-strategy-january', 'Product Strategy · January cohort', 'Six weeks of structured lessons, critique and a supportive group working toward a strategy case study.', '2027-01-11T00:00:00Z', '2027-02-19T23:59:59Z', 24),
('independent-practice-january', 'Independent Practice · January cohort', 'Build your offer and client operating system alongside other independent professionals.', '2027-01-18T00:00:00Z', '2027-02-26T23:59:59Z', 30);

drop policy "Users read their own roles" on public.user_roles;
create policy "Users and admins read roles" on public.user_roles for select to authenticated using (user_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));