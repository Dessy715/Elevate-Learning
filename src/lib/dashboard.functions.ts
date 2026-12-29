import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { sql, type DbRow } from "@/lib/local-db";
import { requireLocalAuth } from "@/lib/local-auth.middleware";

export type DashboardEnrollment = {
  id: string;
  completion_percent: number;
  status: string;
  last_lesson_id: string | null;
  enrolled_at: string;
  course: {
    id: string;
    slug: string;
    title: string;
    subtitle: string;
    description: string;
    category: string;
    level: string;
    duration_minutes: number;
    price_cents: number;
    instructor_name: string;
    instructor_role: string;
    instructor_id: string | null;
    art_key: string;
    skills: string[];
    enrollment_access: string;
    certificate_enabled: boolean;
    published: boolean;
  };
};

export type DashboardNotification = {
  id: string;
  title: string;
  body: string;
  read_at: string | null;
  action_url: string | null;
  created_at: string;
};

export type DashboardCertificate = {
  credential_id: string;
  verification_code: string;
  issued_at: string;
  expires_at: string | null;
  course_title: string;
};

export type DashboardRegistration = {
  session: {
    id: string;
    course_id: string | null;
    title: string;
    description: string;
    host_name: string;
    session_type: string;
    starts_at: string;
    duration_minutes: number;
    capacity: number;
    meeting_provider: string;
    meeting_url: string | null;
  };
};

export type DashboardData = {
  displayName: string;
  enrollments: DashboardEnrollment[];
  notifications: DashboardNotification[];
  registrations: DashboardRegistration[];
  certificates: DashboardCertificate[];
  certificateCount: number;
  badgeCount: number;
};

function toISOOrNull(value: unknown): string | null {
  if (value instanceof Date) return value.toISOString();
  return value as string | null;
}

export const getDashboardData = createServerFn({ method: "GET" })
  .middleware([requireLocalAuth])
  .handler(async ({ context }): Promise<DashboardData> => {
    const profileRows =
      await sql`select display_name from profiles where id = ${context.profileId} limit 1`;
    const displayName = String((profileRows[0] as DbRow)?.["display_name"] ?? "Learner");

    const enrollmentRows = await sql`
      select e.id, e.completion_percent, e.status, e.last_lesson_id, e.enrolled_at,
             c.id as course_id, c.slug, c.title, c.subtitle, c.description, c.category, c.level,
             c.duration_minutes, c.price_cents, c.instructor_name, c.instructor_role, c.instructor_id,
             c.art_key, c.skills, c.enrollment_access, c.certificate_enabled, c.published
      from enrollments e
      join courses c on c.id = e.course_id
      where e.user_id = ${context.profileId}
      order by e.enrolled_at desc
      limit 50
    `;

    const enrollments: DashboardEnrollment[] = enrollmentRows.map((row) => {
      const r = row as DbRow;
      return {
        id: r["id"] as string,
        completion_percent: Number(r["completion_percent"]),
        status: r["status"] as string,
        last_lesson_id: r["last_lesson_id"] as string | null,
        enrolled_at: toISOOrNull(r["enrolled_at"]) ?? "",
        course: {
          id: r["course_id"] as string,
          slug: r["slug"] as string,
          title: r["title"] as string,
          subtitle: r["subtitle"] as string,
          description: r["description"] as string,
          category: r["category"] as string,
          level: r["level"] as string,
          duration_minutes: Number(r["duration_minutes"]),
          price_cents: Number(r["price_cents"]),
          instructor_name: r["instructor_name"] as string,
          instructor_role: r["instructor_role"] as string,
          instructor_id: r["instructor_id"] as string | null,
          art_key: r["art_key"] as string,
          skills: Array.isArray(r["skills"]) ? (r["skills"] as string[]) : [],
          enrollment_access: r["enrollment_access"] as string,
          certificate_enabled: Boolean(r["certificate_enabled"]),
          published: Boolean(r["published"]),
        },
      };
    });

    const notificationRows = await sql`
      select id, title, body, read_at, action_url, created_at
      from notifications
      where user_id = ${context.profileId}
      order by created_at desc
      limit 6
    `;

    const notifications: DashboardNotification[] = notificationRows.map((row) => {
      const r = row as DbRow;
      return {
        id: r["id"] as string,
        title: r["title"] as string,
        body: r["body"] as string,
        read_at: toISOOrNull(r["read_at"]),
        action_url: r["action_url"] as string | null,
        created_at: toISOOrNull(r["created_at"]) ?? "",
      };
    });

    const registrationRows = await sql`
      select ls.id, ls.course_id, ls.title, ls.description, ls.host_name, ls.session_type,
             ls.starts_at, ls.duration_minutes, ls.capacity, ls.meeting_provider, ls.meeting_url
      from session_registrations sr
      join live_sessions ls on ls.id = sr.session_id
      where sr.user_id = ${context.profileId}
      order by sr.registered_at desc
      limit 10
    `;

    const registrations: DashboardRegistration[] = registrationRows.map((row) => {
      const r = row as DbRow;
      return {
        session: {
          id: r["id"] as string,
          course_id: r["course_id"] as string | null,
          title: r["title"] as string,
          description: r["description"] as string,
          host_name: r["host_name"] as string,
          session_type: r["session_type"] as string,
          starts_at: toISOOrNull(r["starts_at"]) ?? "",
          duration_minutes: Number(r["duration_minutes"]),
          capacity: Number(r["capacity"]),
          meeting_provider: r["meeting_provider"] as string,
          meeting_url: r["meeting_url"] as string | null,
        },
      };
    });

    const [certCountRow, certificateRows, badgeCountRow] = await Promise.all([
      sql`select count(*) as cnt from certificates where user_id = ${context.profileId}`,
      sql`
        select c.credential_id, c.verification_code, c.issued_at, c.expires_at,
               courses.title as course_title
        from certificates c
        join courses on courses.id = c.course_id
        where c.user_id = ${context.profileId}
        order by c.issued_at desc
        limit 50
      `,
      sql`select count(*) as cnt from user_badges where user_id = ${context.profileId}`,
    ]);
    const certificateCount = Number((certCountRow[0] as DbRow)?.["cnt"] ?? 0);
    const badgeCount = Number((badgeCountRow[0] as DbRow)?.["cnt"] ?? 0);
    const certificates: DashboardCertificate[] = certificateRows.map((row) => {
      const r = row as DbRow;
      return {
        credential_id: String(r["credential_id"]),
        verification_code: String(r["verification_code"]),
        issued_at: toISOOrNull(r["issued_at"]) ?? "",
        expires_at: toISOOrNull(r["expires_at"]),
        course_title: String(r["course_title"]),
      };
    });

    return {
      displayName,
      enrollments,
      notifications,
      registrations,
      certificates,
      certificateCount,
      badgeCount,
    };
  });

export const markNotificationRead = createServerFn({ method: "POST" })
  .middleware([requireLocalAuth])
  .validator((data) => z.object({ id: z.string().uuid() }).parse(data))
  .handler(async ({ context, data }): Promise<{ success: boolean }> => {
    await sql`
      update notifications
      set read_at = ${new Date().toISOString()}
      where id = ${data.id} and user_id = ${context.profileId}
    `;
    return { success: true };
  });
