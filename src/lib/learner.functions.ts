import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { sql } from "@/lib/local-db";
import { requireLocalAuth } from "@/lib/local-auth.middleware";
import { invoiceRequestSchema } from "@/lib/invoice-validation";
import type { Lesson } from "@/lib/academy-types";

type CourseEnrollment = {
  id: string;
  completion_percent: number;
  status: string;
};

function normalizeDates<T>(rows: readonly object[]): T[] {
  return rows.map(
    (row) =>
      Object.fromEntries(
        Object.entries(row).map(([key, value]) => [
          key,
          value instanceof Date ? value.toISOString() : value,
        ]),
      ) as T,
  );
}

export const getMyCourseEnrollment = createServerFn({ method: "GET" })
  .middleware([requireLocalAuth])
  .validator((data) => z.object({ courseId: z.string().uuid() }).parse(data))
  .handler(async ({ context, data }): Promise<CourseEnrollment | null> => {
    const rows = await sql`
      select id, completion_percent, status
      from enrollments
      where course_id = ${data.courseId} and user_id = ${context.profileId}
      limit 1
    `;
    return rows[0] ? (rows[0] as CourseEnrollment) : null;
  });

export const getPublishedCourseLessons = createServerFn({ method: "GET" })
  .middleware([requireLocalAuth])
  .validator((data) => z.object({ courseId: z.string().uuid() }).parse(data))
  .handler(async ({ data }): Promise<Lesson[]> => {
    const rows = await sql`
      select id, course_id, title, summary, kind, position, duration_minutes,
             is_preview, published, content
      from lessons
      where course_id = ${data.courseId} and published = true
      order by position
      limit 100
    `;
    return normalizeDates<Lesson>(rows);
  });

export const createCourseEnrollment = createServerFn({ method: "POST" })
  .middleware([requireLocalAuth])
  .validator((data) => z.object({ courseId: z.string().uuid() }).parse(data))
  .handler(async ({ context, data }): Promise<{ success: true }> => {
    const course = await sql`
      select id
      from courses
      where id = ${data.courseId} and published = true
      limit 1
    `;
    if (!course[0]) throw new Error("This course is not available for enrollment.");

    await sql`
      insert into enrollments (user_id, course_id, status)
      values (${context.profileId}, ${data.courseId}, 'active')
      on conflict (user_id, course_id) do nothing
    `;
    return { success: true };
  });

export const getMyLiveSessionRegistrations = createServerFn({ method: "GET" })
  .middleware([requireLocalAuth])
  .handler(
    async ({
      context,
    }): Promise<{ session_id: string; meeting_url: string | null; meeting_provider: string }[]> => {
      const rows = await sql`
      select sr.session_id, ls.meeting_url, ls.meeting_provider
      from session_registrations sr
      join live_sessions ls on ls.id = sr.session_id
      where sr.user_id = ${context.profileId}
      order by sr.registered_at desc
      limit 100
    `;
      return rows.map((row) => ({
        session_id: String(row["session_id"]),
        meeting_url: row["meeting_url"] == null ? null : String(row["meeting_url"]),
        meeting_provider: String(row["meeting_provider"]),
      }));
    },
  );

export const registerForLiveSession = createServerFn({ method: "POST" })
  .middleware([requireLocalAuth])
  .validator((data) => z.object({ sessionId: z.string().uuid() }).parse(data))
  .handler(async ({ context, data }): Promise<{ success: true }> => {
    await sql.begin(async (transaction) => {
      const sessions = await transaction`
        select id, capacity
        from live_sessions
        where id = ${data.sessionId} and published = true
        for update
      `;
      const session = sessions[0];
      if (!session) throw new Error("This live session is not available.");

      const existing = await transaction`
        select id from session_registrations
        where user_id = ${context.profileId} and session_id = ${data.sessionId}
        limit 1
      `;
      if (existing[0]) return;

      const countRows = await transaction`
        select count(*) as count
        from session_registrations
        where session_id = ${data.sessionId}
      `;
      if (Number(countRows[0]?.["count"] ?? 0) >= Number(session["capacity"])) {
        throw new Error("This live session is full.");
      }

      await transaction`
        insert into session_registrations (user_id, session_id)
        values (${context.profileId}, ${data.sessionId})
      `;
    });
    return { success: true };
  });

export const cancelLiveSessionRegistration = createServerFn({ method: "POST" })
  .middleware([requireLocalAuth])
  .validator((data) => z.object({ sessionId: z.string().uuid() }).parse(data))
  .handler(async ({ context, data }): Promise<{ success: true }> => {
    await sql`
      delete from session_registrations
      where user_id = ${context.profileId} and session_id = ${data.sessionId}
    `;
    return { success: true };
  });

export const createInvoiceRequest = createServerFn({ method: "POST" })
  .middleware([requireLocalAuth])
  .validator((data) => invoiceRequestSchema.parse(data))
  .handler(async ({ context, data }): Promise<{ success: true }> => {
    await sql`
      insert into invoice_requests (user_id, company_name, work_email, seats, message)
      values (${context.profileId}, ${data.companyName}, ${data.workEmail}, ${data.seats}, ${data.message})
    `;
    return { success: true };
  });
