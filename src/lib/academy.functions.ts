import { createServerFn } from "@tanstack/react-start";
import postgres from "postgres";
import type { AcademyData } from "@/lib/academy-types";

export const getPublicAcademy = createServerFn({ method: "GET" }).handler(async (): Promise<AcademyData> => {
  const databaseUrl = process.env["DATABASE_URL"];
  if (!databaseUrl) {
    throw new Error("Set DATABASE_URL to load the academy.");
  }

  const sql = postgres(databaseUrl, {
    transform: {
      column: {
        from: (str: string) => str,
      },
    },
  });

  try {
    const [courses, paths, pathCourses, sessions, previewLessons, badges] = await Promise.all([
      sql`select id, slug, title, subtitle, description, category, level, duration_minutes, price_cents, instructor_name, instructor_role, instructor_id, art_key, skills, enrollment_access, certificate_enabled, published from courses where published = true order by title limit 100`,
      sql`select id, slug, title, eyebrow, description, outcome, level, art_key from learning_paths where published = true order by title limit 50`,
      sql`select path_id, course_id, position, required from path_courses order by position limit 200`,
      sql`select id, course_id, title, description, host_name, session_type, starts_at, duration_minutes, capacity, meeting_provider from live_sessions where published = true and starts_at >= ${new Date().toISOString()} order by starts_at limit 50`,
      sql`select id, course_id, title, summary, kind, position, duration_minutes, is_preview, published, content from lessons where published = true and is_preview = true order by position limit 100`,
      sql`select id, slug, name, description, icon, art_key from badges order by name limit 50`,
    ]);

    return {
      courses: (courses ?? []) as unknown as AcademyData["courses"],
      paths: (paths ?? []) as unknown as AcademyData["paths"],
      pathCourses: pathCourses as unknown as AcademyData["pathCourses"],
      sessions: sessions.map((session: any) => ({
        ...session,
        starts_at: session.starts_at instanceof Date ? session.starts_at.toISOString() : session.starts_at,
        meeting_url: null,
      })) as AcademyData["sessions"],
      previewLessons: (previewLessons ?? []) as unknown as AcademyData["previewLessons"],
      badges: (badges ?? []) as unknown as AcademyData["badges"],
    };
  } finally {
    await sql.end();
  }
});
