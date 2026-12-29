DROP POLICY "Members can read profiles" ON public.profiles;
CREATE POLICY "Members can read profiles" ON public.profiles
  FOR SELECT
  TO authenticated
  USING (
    id = (select auth.uid())
    OR (select public.has_role((select auth.uid()), 'admin'))
  );

DROP POLICY "Members read discussions" ON public.discussions;
CREATE POLICY "Members read discussions" ON public.discussions
  FOR SELECT
  TO authenticated
  USING (
    author_id = (select auth.uid())
    OR (select public.has_role((select auth.uid()), 'admin'))
    OR (
      course_id IS NOT NULL
      AND (
        EXISTS (
          SELECT 1
          FROM public.enrollments e
          WHERE e.course_id = discussions.course_id
            AND e.user_id = (select auth.uid())
        )
        OR EXISTS (
          SELECT 1
          FROM public.courses c
          WHERE c.id = discussions.course_id
            AND c.instructor_id = (select auth.uid())
        )
      )
    )
    OR (
      course_id IS NULL
      AND (
        cohort_tag = 'Open community'
        OR EXISTS (
          SELECT 1
          FROM public.cohorts c
          JOIN public.cohort_members cm ON cm.cohort_id = c.id
          WHERE c.slug = discussions.cohort_tag
            AND cm.user_id = (select auth.uid())
        )
      )
    )
  );

DROP POLICY "Members read replies" ON public.discussion_replies;
CREATE POLICY "Members read replies" ON public.discussion_replies
  FOR SELECT
  TO authenticated
  USING (
    author_id = (select auth.uid())
    OR (select public.has_role((select auth.uid()), 'admin'))
    OR EXISTS (
      SELECT 1
      FROM public.discussions d
      WHERE d.id = discussion_replies.discussion_id
    )
  );