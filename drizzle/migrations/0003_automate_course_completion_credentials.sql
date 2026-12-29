create or replace function public.sync_course_progress()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  target_course_id uuid;
  total_lessons integer;
  completed_lessons integer;
  percent integer;
  course_record record;
  first_badge_id uuid;
begin
  select course_id into target_course_id from public.lessons where id = new.lesson_id;
  select count(*) into total_lessons from public.lessons where course_id = target_course_id and published = true;
  select count(*) into completed_lessons
  from public.lesson_progress lp
  join public.lessons l on l.id = lp.lesson_id
  where lp.user_id = new.user_id and l.course_id = target_course_id and l.published = true and lp.status = 'completed';
  percent := case when total_lessons = 0 then 0 else round((completed_lessons::numeric / total_lessons) * 100) end;
  update public.enrollments
  set completion_percent = percent,
      last_lesson_id = new.lesson_id,
      status = case when percent = 100 then 'completed' else 'active' end,
      completed_at = case when percent = 100 then coalesce(completed_at, now()) else null end
  where user_id = new.user_id and course_id = target_course_id;

  select id into first_badge_id from public.badges where slug = 'first-steps';
  if first_badge_id is not null then
    insert into public.user_badges (user_id, badge_id) values (new.user_id, first_badge_id) on conflict do nothing;
  end if;

  if percent = 100 and exists (select 1 from public.enrollments where user_id = new.user_id and course_id = target_course_id) then
    select * into course_record from public.courses where id = target_course_id;
    if course_record.certificate_enabled then
      insert into public.certificates (user_id, course_id, credential_id, verification_code, expires_at, renewal_due_at)
      values (
        new.user_id,
        target_course_id,
        'EL-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12)),
        upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 16)),
        case when course_record.category = 'Technology' then now() + interval '1 year' else null end,
        case when course_record.category = 'Technology' then now() + interval '11 months' else null end
      ) on conflict (user_id, course_id) do nothing;
    end if;
    insert into public.skills_records (user_id, course_id, skill)
    select new.user_id, target_course_id, unnest(course_record.skills) on conflict do nothing;
    insert into public.notifications (user_id, title, body, kind, action_url)
    values (new.user_id, 'Course complete — credential earned', 'You completed ' || course_record.title || '. Your certificate and updated skills transcript are ready.', 'credential', '/certificates');
  end if;
  return new;
end;
$$;
create trigger sync_progress_after_save after insert or update on public.lesson_progress for each row execute procedure public.sync_course_progress();