import { randomUUID } from "node:crypto";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { sql, type DbRow } from "@/lib/local-db";
import { requireLocalAuth } from "@/lib/local-auth.middleware";
import { lessonContentSchemas } from "@/lib/lesson-content";
import { scoreQuiz } from "@/lib/learning-rules";
import type { Course, Lesson } from "@/lib/academy-types";

export type LearnCertificate = {
  credential_id: string;
  verification_code: string;
  issued_at: string;
  expires_at: string | null;
};

export type LearnProgress = {
  id: string;
  lesson_id: string;
  status: string;
  exercise_response: string | null;
  score: number | null;
};

export type LearnEnrollment = {
  id: string;
  completion_percent: number;
  status: string;
  last_lesson_id: string | null;
};

export type LearnData = {
  course: Course;
  learnerName: string;
  lessons: Lesson[];
  enrollment: LearnEnrollment | null;
  progress: LearnProgress[];
  certificate: LearnCertificate | null;
};

function toISOOrNull(value: unknown): string | null {
  if (value instanceof Date) return value.toISOString();
  return value as string | null;
}

export const getLearnCourseData = createServerFn({ method: "GET" })
  .middleware([requireLocalAuth])
  .validator((data) => z.object({ courseSlug: z.string().min(1).max(160) }).parse(data))
  .handler(async ({ context, data }): Promise<LearnData> => {
    const courseRows = await sql`
      select id, slug, title, subtitle, description, category, level, duration_minutes,
             price_cents, instructor_name, instructor_role, instructor_id, art_key, skills,
             enrollment_access, certificate_enabled, published
      from courses
      where slug = ${data.courseSlug}
      limit 1
    `;
    if (!courseRows[0]) throw new Error("Course not found");
    const course = courseRows[0] as unknown as Course;

    const lessonRows = await sql`
      select id, course_id, title, summary, kind, position, duration_minutes, is_preview, published, content
      from lessons
      where course_id = ${course.id} and published = true
      order by position
      limit 100
    `;
    const lessons = lessonRows.map((row) => row as unknown as Lesson);

    const enrollmentRows = await sql`
      select id, completion_percent, status, last_lesson_id
      from enrollments
      where course_id = ${course.id} and user_id = ${context.profileId}
      limit 1
    `;
    const enrollment = enrollmentRows[0] as unknown as LearnEnrollment | null;

    const [profileRows, certificateRows, progressRows] = await Promise.all([
      sql`select display_name from profiles where id = ${context.profileId} limit 1`,
      sql`
        select credential_id, verification_code, issued_at, expires_at
        from certificates
        where user_id = ${context.profileId} and course_id = ${course.id}
        limit 1
      `,
      sql`
      select id, lesson_id, status, exercise_response, score
      from lesson_progress
      where user_id = ${context.profileId}
      limit 1000
      `,
    ]);
    const progress = progressRows.map((row) => {
      const r = row as DbRow;
      return {
        id: r["id"] as string,
        lesson_id: r["lesson_id"] as string,
        status: r["status"] as string,
        exercise_response: r["exercise_response"] as string | null,
        score: r["score"] === null ? null : Number(r["score"]),
      } as LearnProgress;
    });

    const certificateRow = certificateRows[0] as DbRow | undefined;
    const certificate = certificateRow
      ? {
          credential_id: String(certificateRow["credential_id"]),
          verification_code: String(certificateRow["verification_code"]),
          issued_at: toISOOrNull(certificateRow["issued_at"]) ?? "",
          expires_at: toISOOrNull(certificateRow["expires_at"]),
        }
      : null;

    return {
      course,
      learnerName: String(profileRows[0]?.["display_name"] ?? "Learner"),
      lessons,
      enrollment,
      progress,
      certificate,
    };
  });

export const saveLessonProgress = createServerFn({ method: "POST" })
  .middleware([requireLocalAuth])
  .validator((data) =>
    z
      .object({
        lessonId: z.string().uuid(),
        status: z.literal("completed"),
        exerciseResponse: z.string().nullable(),
        score: z.number().int().min(0).max(100).nullable(),
        completedAt: z.string().datetime(),
        updatedAt: z.string().datetime(),
      })
      .parse(data),
  )
  .handler(
    async ({
      context,
      data,
    }): Promise<{
      success: boolean;
      courseCompleted: boolean;
      certificate: LearnCertificate | null;
    }> => {
      return sql.begin(async (transaction) => {
        const lessonRows = await transaction`
        select e.id, e.completed_at, l.course_id, l.kind, c.category,
               c.certificate_enabled
        from enrollments e
        join lessons l on l.course_id = e.course_id
        join courses c on c.id = e.course_id
        where e.user_id = ${context.profileId}
          and l.id = ${data.lessonId}
          and l.published = true
        limit 1
        for update of e
      `;
        const lesson = lessonRows[0];
        if (!lesson) {
          throw new Error(
            "Enroll in this course and open a published lesson before saving progress.",
          );
        }

        const kind = String(lesson["kind"]);
        if (kind === "exercise" && (data.exerciseResponse?.trim().length ?? 0) < 20) {
          throw new Error("Submit at least 20 characters for this exercise.");
        }

        let score: number | null = null;
        if (kind === "quiz") {
          const passedAttempts = await transaction`
          select score
          from quiz_attempts
          where user_id = ${context.profileId}
            and lesson_id = ${data.lessonId}
            and passed = true
          order by attempted_at desc
          limit 1
        `;
          if (!passedAttempts[0]) {
            throw new Error("Pass this quiz before marking its lesson complete.");
          }
          score = Number(passedAttempts[0]["score"]);
        }

        const now = new Date().toISOString();
        await transaction`
        insert into lesson_progress (
          user_id, lesson_id, status, exercise_response, score, completed_at, updated_at
        )
        values (
          ${context.profileId}, ${data.lessonId}, 'completed',
          ${kind === "exercise" ? data.exerciseResponse : null}, ${score},
          ${now}, ${now}
        )
        on conflict (user_id, lesson_id) do update set
          status = excluded.status,
          exercise_response = excluded.exercise_response,
          score = excluded.score,
          completed_at = excluded.completed_at,
          updated_at = excluded.updated_at
      `;

        const counts = await transaction`
        select
          count(*)::int as total,
          count(*) filter (
            where exists (
              select 1 from lesson_progress lp
              where lp.user_id = ${context.profileId}
                and lp.lesson_id = lessons.id
                and lp.status = 'completed'
            )
          )::int as completed
        from lessons
        where course_id = ${lesson["course_id"]}
          and published = true
      `;
        const total = Number(counts[0]?.["total"] ?? 0);
        const completed = Number(counts[0]?.["completed"] ?? 0);
        const completionPercent = total ? Math.round((completed / total) * 100) : 0;
        const courseCompleted = total > 0 && completed === total;
        await transaction`
        update enrollments
        set completion_percent = ${completionPercent},
            last_lesson_id = ${data.lessonId},
            status = ${courseCompleted ? "completed" : "active"},
            completed_at = case
              when ${courseCompleted} then coalesce(completed_at, ${now})
              else null
            end
        where id = ${lesson["id"]}
      `;

        let certificate: LearnCertificate | null = null;
        if (courseCompleted && lesson["certificate_enabled"] === true) {
          const issuedAt = new Date();
          let expiresAt: string | null = null;
          let renewalDueAt: string | null = null;
          if (lesson["category"] === "Technology") {
            const expiry = new Date(issuedAt);
            expiry.setUTCFullYear(expiry.getUTCFullYear() + 1);
            expiresAt = expiry.toISOString();
            const renewal = new Date(issuedAt);
            renewal.setUTCMonth(renewal.getUTCMonth() + 11);
            renewalDueAt = renewal.toISOString();
          }
          const certificateId = randomUUID().replaceAll("-", "").slice(0, 12).toUpperCase();
          const verificationCode = randomUUID().replaceAll("-", "").slice(0, 20).toUpperCase();
          let certificateRows = await transaction`
          insert into certificates (
            user_id, course_id, credential_id, verification_code, expires_at, renewal_due_at
          )
          values (
            ${context.profileId}, ${lesson["course_id"]},
            ${`EL-${certificateId}`}, ${verificationCode}, ${expiresAt}, ${renewalDueAt}
          )
          on conflict (user_id, course_id) do nothing
          returning credential_id, verification_code, issued_at, expires_at
        `;
          if (!certificateRows[0]) {
            certificateRows = await transaction`
            select credential_id, verification_code, issued_at, expires_at
            from certificates
            where user_id = ${context.profileId} and course_id = ${lesson["course_id"]}
            limit 1
          `;
          }
          const issued = certificateRows[0] as DbRow | undefined;
          if (issued) {
            certificate = {
              credential_id: String(issued["credential_id"]),
              verification_code: String(issued["verification_code"]),
              issued_at: toISOOrNull(issued["issued_at"]) ?? "",
              expires_at: toISOOrNull(issued["expires_at"]),
            };
          }
        }

        return { success: true, courseCompleted, certificate };
      });
    },
  );

export const saveQuizAttempt = createServerFn({ method: "POST" })
  .middleware([requireLocalAuth])
  .validator((data) =>
    z
      .object({
        lessonId: z.string().uuid(),
        answers: z.array(z.number().int().min(0)).max(100),
      })
      .parse(data),
  )
  .handler(
    async ({ context, data }): Promise<{ success: boolean; score: number; passed: boolean }> => {
      const rows = await sql`
      select l.content
      from enrollments e
      join lessons l on l.course_id = e.course_id
      where e.user_id = ${context.profileId}
        and l.id = ${data.lessonId}
        and l.kind = 'quiz'
        and l.published = true
      limit 1
    `;
      if (!rows[0]) throw new Error("Enroll in this course before submitting a quiz.");
      const content = lessonContentSchemas.quiz.safeParse(rows[0]["content"]);
      if (!content.success) throw new Error("This quiz is not configured correctly.");
      if (
        data.answers.length !== content.data.questions.length ||
        data.answers.some(
          (answer, index) => answer >= content.data.questions[index]!.options.length,
        )
      ) {
        throw new Error("Answer every quiz question using one of its listed choices.");
      }

      const score = scoreQuiz(content.data.questions, data.answers);
      const passed = score >= 70;

      await sql`
      insert into quiz_attempts (user_id, lesson_id, answers, score, passed, attempted_at)
      values (
        ${context.profileId}, ${data.lessonId}, ${JSON.stringify(data.answers)}::jsonb,
        ${score}, ${passed}, ${new Date().toISOString()}
      )
    `;
      return { success: true, score, passed };
    },
  );
