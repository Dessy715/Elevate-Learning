create type public.app_role as enum ('admin', 'instructor', 'learner');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null,
  headline text not null default '',
  bio text not null default '',
  avatar_url text,
  timezone text not null default 'UTC',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select, insert, update, delete on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;
create policy "Members can read profiles" on public.profiles for select to authenticated using (true);
create policy "Users create their own profile" on public.profiles for insert to authenticated with check (id = (select auth.uid()));
create policy "Users update their own profile" on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

create table public.profile_preferences (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  weekly_goal integer not null default 3,
  email_reminders boolean not null default true,
  session_invites boolean not null default true,
  new_course_alerts boolean not null default true,
  reduced_motion boolean not null default false,
  updated_at timestamptz not null default now()
);
grant select, insert, update, delete on public.profile_preferences to authenticated;
grant all on public.profile_preferences to service_role;
alter table public.profile_preferences enable row level security;
create policy "Users read own preferences" on public.profile_preferences for select to authenticated using (user_id = (select auth.uid()));
create policy "Users create own preferences" on public.profile_preferences for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Users update own preferences" on public.profile_preferences for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null default 'learner',
  created_at timestamptz not null default now(),
  unique(user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;
create index user_roles_user_idx on public.user_roles(user_id);
create policy "Users read their own roles" on public.user_roles for select to authenticated using (user_id = (select auth.uid()));

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(nullif(new.raw_user_meta_data ->> 'display_name', ''), split_part(new.email, '@', 1), 'Learner'));
  insert into public.profile_preferences (user_id) values (new.id);
  insert into public.user_roles (user_id, role) values (new.id, 'learner');
  return new;
end;
$$;
create trigger on_auth_user_created after insert on auth.users for each row execute procedure public.handle_new_user();

alter table public.courses add column instructor_id uuid references public.profiles(id) on delete set null;
create index courses_instructor_idx on public.courses(instructor_id);
drop policy "Published courses are readable by members" on public.courses;
create policy "Members read accessible courses" on public.courses for select to authenticated using (published = true or instructor_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));
create policy "Instructors and admins create courses" on public.courses for insert to authenticated with check (((select public.has_role((select auth.uid()), 'instructor')) and instructor_id = (select auth.uid())) or (select public.has_role((select auth.uid()), 'admin')));
create policy "Instructors and admins update courses" on public.courses for update to authenticated using (instructor_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin'))) with check (instructor_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));
create policy "Instructors and admins delete courses" on public.courses for delete to authenticated using (instructor_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));

create policy "Admins create paths" on public.learning_paths for insert to authenticated with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins update paths" on public.learning_paths for update to authenticated using ((select public.has_role((select auth.uid()), 'admin'))) with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins delete paths" on public.learning_paths for delete to authenticated using ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins create path courses" on public.path_courses for insert to authenticated with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins update path courses" on public.path_courses for update to authenticated using ((select public.has_role((select auth.uid()), 'admin'))) with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins delete path courses" on public.path_courses for delete to authenticated using ((select public.has_role((select auth.uid()), 'admin')));

drop policy "Members read published lessons" on public.lessons;
create policy "Members read accessible lessons" on public.lessons for select to authenticated using ((published = true and exists (select 1 from public.courses c where c.id = course_id and c.published = true)) or exists (select 1 from public.courses c where c.id = course_id and (c.instructor_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')))));
create policy "Course editors create lessons" on public.lessons for insert to authenticated with check (exists (select 1 from public.courses c where c.id = course_id and (c.instructor_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')))));
create policy "Course editors update lessons" on public.lessons for update to authenticated using (exists (select 1 from public.courses c where c.id = course_id and (c.instructor_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin'))))) with check (exists (select 1 from public.courses c where c.id = course_id and (c.instructor_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')))));
create policy "Course editors delete lessons" on public.lessons for delete to authenticated using (exists (select 1 from public.courses c where c.id = course_id and (c.instructor_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')))));

create policy "Session hosts and admins create sessions" on public.live_sessions for insert to authenticated with check ((select public.has_role((select auth.uid()), 'instructor')) or (select public.has_role((select auth.uid()), 'admin')));
create policy "Session hosts and admins update sessions" on public.live_sessions for update to authenticated using ((select public.has_role((select auth.uid()), 'instructor')) or (select public.has_role((select auth.uid()), 'admin'))) with check ((select public.has_role((select auth.uid()), 'instructor')) or (select public.has_role((select auth.uid()), 'admin')));
create policy "Session hosts and admins delete sessions" on public.live_sessions for delete to authenticated using ((select public.has_role((select auth.uid()), 'instructor')) or (select public.has_role((select auth.uid()), 'admin')));

create table public.enrollments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  course_id uuid not null references public.courses(id) on delete cascade,
  status text not null default 'active',
  completion_percent integer not null default 0,
  last_lesson_id uuid references public.lessons(id) on delete set null,
  enrolled_at timestamptz not null default now(),
  completed_at timestamptz,
  unique(user_id, course_id)
);
grant select, insert, update, delete on public.enrollments to authenticated;
grant all on public.enrollments to service_role;
alter table public.enrollments enable row level security;
create index enrollments_user_idx on public.enrollments(user_id, enrolled_at desc);
create index enrollments_course_idx on public.enrollments(course_id);
create policy "Learners and admins read enrollments" on public.enrollments for select to authenticated using (user_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));
create policy "Learners enroll themselves" on public.enrollments for insert to authenticated with check (user_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));
create policy "Admins update enrollments" on public.enrollments for update to authenticated using ((select public.has_role((select auth.uid()), 'admin'))) with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins delete enrollments" on public.enrollments for delete to authenticated using ((select public.has_role((select auth.uid()), 'admin')));

create table public.lesson_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  status text not null default 'in_progress',
  exercise_response text,
  score integer,
  completed_at timestamptz,
  updated_at timestamptz not null default now(),
  unique(user_id, lesson_id)
);
grant select, insert, update, delete on public.lesson_progress to authenticated;
grant all on public.lesson_progress to service_role;
alter table public.lesson_progress enable row level security;
create index lesson_progress_user_idx on public.lesson_progress(user_id, updated_at desc);
create index lesson_progress_lesson_idx on public.lesson_progress(lesson_id);
create policy "Learners read own progress" on public.lesson_progress for select to authenticated using (user_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));
create policy "Learners create own progress" on public.lesson_progress for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Learners update own progress" on public.lesson_progress for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Learners delete own progress" on public.lesson_progress for delete to authenticated using (user_id = (select auth.uid()));

create table public.quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  answers jsonb not null default '[]',
  score integer not null,
  passed boolean not null,
  attempted_at timestamptz not null default now()
);
grant select, insert on public.quiz_attempts to authenticated;
grant all on public.quiz_attempts to service_role;
alter table public.quiz_attempts enable row level security;
create index quiz_attempts_user_idx on public.quiz_attempts(user_id, attempted_at desc);
create index quiz_attempts_lesson_idx on public.quiz_attempts(lesson_id);
create policy "Learners read own quiz attempts" on public.quiz_attempts for select to authenticated using (user_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));
create policy "Learners submit own quiz attempts" on public.quiz_attempts for insert to authenticated with check (user_id = (select auth.uid()));

create table public.certificates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  course_id uuid not null references public.courses(id) on delete cascade,
  credential_id text unique not null,
  verification_code text unique not null,
  issued_at timestamptz not null default now(),
  expires_at timestamptz,
  renewal_due_at timestamptz,
  unique(user_id, course_id)
);
grant select on public.certificates to authenticated;
grant all on public.certificates to service_role;
alter table public.certificates enable row level security;
create index certificates_user_idx on public.certificates(user_id, issued_at desc);
create index certificates_course_idx on public.certificates(course_id);
create policy "Learners read own certificates" on public.certificates for select to authenticated using (user_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));

create table public.user_badges (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  badge_id uuid not null references public.badges(id) on delete cascade,
  awarded_at timestamptz not null default now(),
  unique(user_id, badge_id)
);
grant select on public.user_badges to authenticated;
grant all on public.user_badges to service_role;
alter table public.user_badges enable row level security;
create index user_badges_user_idx on public.user_badges(user_id);
create index user_badges_badge_idx on public.user_badges(badge_id);
create policy "Learners read own badges" on public.user_badges for select to authenticated using (user_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));

create table public.session_registrations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  session_id uuid not null references public.live_sessions(id) on delete cascade,
  registered_at timestamptz not null default now(),
  attended_at timestamptz,
  unique(user_id, session_id)
);
grant select, insert, update, delete on public.session_registrations to authenticated;
grant all on public.session_registrations to service_role;
alter table public.session_registrations enable row level security;
create index session_registrations_user_idx on public.session_registrations(user_id);
create index session_registrations_session_idx on public.session_registrations(session_id);
create policy "Learners read own registrations" on public.session_registrations for select to authenticated using (user_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));
create policy "Learners register themselves" on public.session_registrations for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Learners cancel own registrations" on public.session_registrations for delete to authenticated using (user_id = (select auth.uid()));

create table public.discussions (
  id uuid primary key default gen_random_uuid(),
  course_id uuid references public.courses(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  body text not null,
  cohort_tag text not null default 'Open community',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select, insert, update, delete on public.discussions to authenticated;
grant all on public.discussions to service_role;
alter table public.discussions enable row level security;
create index discussions_course_idx on public.discussions(course_id, created_at desc);
create index discussions_author_idx on public.discussions(author_id);
create policy "Members read discussions" on public.discussions for select to authenticated using (true);
create policy "Members start discussions" on public.discussions for insert to authenticated with check (author_id = (select auth.uid()));
create policy "Authors and admins update discussions" on public.discussions for update to authenticated using (author_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin'))) with check (author_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));
create policy "Authors and admins delete discussions" on public.discussions for delete to authenticated using (author_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));

create table public.discussion_replies (
  id uuid primary key default gen_random_uuid(),
  discussion_id uuid not null references public.discussions(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null,
  is_instructor_answer boolean not null default false,
  created_at timestamptz not null default now()
);
grant select, insert, update, delete on public.discussion_replies to authenticated;
grant all on public.discussion_replies to service_role;
alter table public.discussion_replies enable row level security;
create index discussion_replies_thread_idx on public.discussion_replies(discussion_id, created_at);
create index discussion_replies_author_idx on public.discussion_replies(author_id);
create policy "Members read replies" on public.discussion_replies for select to authenticated using (true);
create policy "Members reply to discussions" on public.discussion_replies for insert to authenticated with check (author_id = (select auth.uid()));
create policy "Authors and admins update replies" on public.discussion_replies for update to authenticated using (author_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin'))) with check (author_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));
create policy "Authors and admins delete replies" on public.discussion_replies for delete to authenticated using (author_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));

create table public.mentorship_requests (
  id uuid primary key default gen_random_uuid(),
  learner_id uuid not null references public.profiles(id) on delete cascade,
  course_id uuid references public.courses(id) on delete set null,
  topic text not null,
  message text not null,
  status text not null default 'open',
  instructor_response text,
  created_at timestamptz not null default now(),
  responded_at timestamptz
);
grant select, insert, update on public.mentorship_requests to authenticated;
grant all on public.mentorship_requests to service_role;
alter table public.mentorship_requests enable row level security;
create index mentorship_requests_learner_idx on public.mentorship_requests(learner_id, created_at desc);
create index mentorship_requests_course_idx on public.mentorship_requests(course_id);
create policy "Learners and instructors read mentoring" on public.mentorship_requests for select to authenticated using (learner_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'instructor')) or (select public.has_role((select auth.uid()), 'admin')));
create policy "Learners request mentoring" on public.mentorship_requests for insert to authenticated with check (learner_id = (select auth.uid()));
create policy "Instructors respond to mentoring" on public.mentorship_requests for update to authenticated using ((select public.has_role((select auth.uid()), 'instructor')) or (select public.has_role((select auth.uid()), 'admin'))) with check ((select public.has_role((select auth.uid()), 'instructor')) or (select public.has_role((select auth.uid()), 'admin')));

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  body text not null,
  kind text not null default 'learning',
  action_url text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
grant select, update, delete on public.notifications to authenticated;
grant all on public.notifications to service_role;
alter table public.notifications enable row level security;
create index notifications_user_idx on public.notifications(user_id, created_at desc);
create policy "Users read own notifications" on public.notifications for select to authenticated using (user_id = (select auth.uid()));
create policy "Users update own notifications" on public.notifications for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Users delete own notifications" on public.notifications for delete to authenticated using (user_id = (select auth.uid()));

create table public.teams (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now()
);
grant select, insert, update, delete on public.teams to authenticated;
grant all on public.teams to service_role;
alter table public.teams enable row level security;
create index teams_owner_idx on public.teams(owner_id);

create table public.team_members (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  member_role text not null default 'learner',
  created_at timestamptz not null default now(),
  unique(team_id, user_id)
);
grant select, insert, update, delete on public.team_members to authenticated;
grant all on public.team_members to service_role;
alter table public.team_members enable row level security;
create index team_members_user_team_idx on public.team_members(user_id, team_id);
create index team_members_team_idx on public.team_members(team_id);

create or replace function public.user_team_ids()
returns setof uuid language sql stable security definer set search_path = public as $$
  select id from public.teams where owner_id = (select auth.uid())
  union
  select team_id from public.team_members where user_id = (select auth.uid())
$$;
revoke execute on function public.user_team_ids() from public, anon;
grant execute on function public.user_team_ids() to authenticated, service_role;

create policy "Members read their teams" on public.teams for select to authenticated using (id in (select public.user_team_ids()) or (select public.has_role((select auth.uid()), 'admin')));
create policy "Users create owned teams" on public.teams for insert to authenticated with check (owner_id = (select auth.uid()));
create policy "Owners and admins update teams" on public.teams for update to authenticated using (owner_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin'))) with check (owner_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));
create policy "Owners and admins delete teams" on public.teams for delete to authenticated using (owner_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));
create policy "Members read team membership" on public.team_members for select to authenticated using (user_id = (select auth.uid()) or team_id in (select public.user_team_ids()) or (select public.has_role((select auth.uid()), 'admin')));
create policy "Owners add team members" on public.team_members for insert to authenticated with check (team_id in (select id from public.teams where owner_id = (select auth.uid())) or (select public.has_role((select auth.uid()), 'admin')));
create policy "Owners update team members" on public.team_members for update to authenticated using (team_id in (select id from public.teams where owner_id = (select auth.uid())) or (select public.has_role((select auth.uid()), 'admin'))) with check (team_id in (select id from public.teams where owner_id = (select auth.uid())) or (select public.has_role((select auth.uid()), 'admin')));
create policy "Owners remove team members" on public.team_members for delete to authenticated using (team_id in (select id from public.teams where owner_id = (select auth.uid())) or user_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));

create table public.course_assignments (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams(id) on delete cascade,
  course_id uuid not null references public.courses(id) on delete cascade,
  assigned_by uuid not null references public.profiles(id) on delete cascade,
  due_at timestamptz,
  created_at timestamptz not null default now(),
  unique(team_id, course_id)
);
grant select, insert, update, delete on public.course_assignments to authenticated;
grant all on public.course_assignments to service_role;
alter table public.course_assignments enable row level security;
create index course_assignments_team_idx on public.course_assignments(team_id);
create index course_assignments_course_idx on public.course_assignments(course_id);
create policy "Members read team assignments" on public.course_assignments for select to authenticated using (team_id in (select public.user_team_ids()) or (select public.has_role((select auth.uid()), 'admin')));
create policy "Owners assign courses" on public.course_assignments for insert to authenticated with check (team_id in (select id from public.teams where owner_id = (select auth.uid())) and assigned_by = (select auth.uid()));
create policy "Owners update assignments" on public.course_assignments for update to authenticated using (team_id in (select id from public.teams where owner_id = (select auth.uid()))) with check (team_id in (select id from public.teams where owner_id = (select auth.uid())));
create policy "Owners delete assignments" on public.course_assignments for delete to authenticated using (team_id in (select id from public.teams where owner_id = (select auth.uid())));

create table public.invoice_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  company_name text not null,
  work_email text not null,
  seats integer not null default 5,
  message text not null default '',
  status text not null default 'new',
  created_at timestamptz not null default now()
);
grant select, insert, update on public.invoice_requests to authenticated;
grant all on public.invoice_requests to service_role;
alter table public.invoice_requests enable row level security;
create index invoice_requests_user_idx on public.invoice_requests(user_id, created_at desc);
create policy "Buyers read own invoice requests" on public.invoice_requests for select to authenticated using (user_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));
create policy "Buyers create invoice requests" on public.invoice_requests for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Admins update invoice requests" on public.invoice_requests for update to authenticated using ((select public.has_role((select auth.uid()), 'admin'))) with check ((select public.has_role((select auth.uid()), 'admin')));

create table public.integration_settings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  provider text not null,
  connected boolean not null default false,
  settings jsonb not null default '{}',
  updated_at timestamptz not null default now(),
  unique(user_id, provider)
);
grant select, insert, update, delete on public.integration_settings to authenticated;
grant all on public.integration_settings to service_role;
alter table public.integration_settings enable row level security;
create index integration_settings_user_idx on public.integration_settings(user_id);
create policy "Users manage own integrations" on public.integration_settings for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create table public.skills_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  course_id uuid not null references public.courses(id) on delete cascade,
  skill text not null,
  earned_at timestamptz not null default now(),
  unique(user_id, course_id, skill)
);
grant select on public.skills_records to authenticated;
grant all on public.skills_records to service_role;
alter table public.skills_records enable row level security;
create index skills_records_user_idx on public.skills_records(user_id, earned_at desc);
create index skills_records_course_idx on public.skills_records(course_id);
create policy "Learners read own skills" on public.skills_records for select to authenticated using (user_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  metadata jsonb not null default '{}',
  created_at timestamptz not null default now()
);
grant select on public.audit_logs to authenticated;
grant all on public.audit_logs to service_role;
alter table public.audit_logs enable row level security;
create index audit_logs_created_idx on public.audit_logs(created_at desc);
create index audit_logs_actor_idx on public.audit_logs(actor_id);
create policy "Admins read audit logs" on public.audit_logs for select to authenticated using ((select public.has_role((select auth.uid()), 'admin')));

create or replace function public.record_audit_event()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values ((select auth.uid()), tg_op, tg_table_name, new.id, jsonb_build_object('recorded_by', 'database_trigger'));
  return new;
end;
$$;
create trigger audit_course_changes after insert or update on public.courses for each row execute procedure public.record_audit_event();
create trigger audit_enrollment_changes after insert or update on public.enrollments for each row execute procedure public.record_audit_event();
create trigger audit_certificate_changes after insert or update on public.certificates for each row execute procedure public.record_audit_event();

create or replace function public.notify_enrollment()
returns trigger language plpgsql security definer set search_path = public as $$
declare course_title text;
begin
  select title into course_title from public.courses where id = new.course_id;
  insert into public.notifications (user_id, title, body, kind, action_url)
  values (new.user_id, 'You are enrolled', 'Your place in ' || course_title || ' is ready. Start with the first lesson whenever you are ready.', 'course', '/learn/' || (select slug from public.courses where id = new.course_id));
  return new;
end;
$$;
create trigger notify_after_enrollment after insert on public.enrollments for each row execute procedure public.notify_enrollment();