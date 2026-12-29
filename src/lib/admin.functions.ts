import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { sql, type DbRow } from "@/lib/local-db";
import { requireLocalAuth } from "@/lib/local-auth.middleware";
import { isOperationalEmailConfigured, sendOperationalEmail } from "@/lib/auth";
import {
  createGoogleMeetEvent,
  deleteGoogleMeetEvent,
  getGoogleCalendarConnectionStatus,
  updateGoogleMeetEvent,
} from "@/lib/google-calendar";
import { lessonContentSchemas } from "@/lib/lesson-content";
import {
  formatCurrency,
  type Course,
  type LearningPath,
  type Lesson,
  type LiveSession,
  type PathCourse,
} from "@/lib/academy-types";

type AdminProfile = {
  id: string;
  display_name: string;
  headline: string;
  created_at: string;
};

type AdminRole = {
  user_id: string;
  role: "admin" | "instructor" | "learner";
};

type AdminEnrollment = {
  id: string;
  user_id: string;
  course_id: string;
  status: string;
  completion_percent: number;
  enrolled_at: string;
  completed_at: string | null;
};

type AdminRegistration = {
  id: string;
  user_id: string;
  session_id: string;
  registered_at: string;
  attended_at: string | null;
};

type AdminInvoice = {
  id: string;
  user_id: string;
  company_name: string;
  work_email: string;
  seats: number;
  message: string;
  status: string;
  created_at: string;
};

type AdminLearningPath = LearningPath & { published: boolean };

type JsonValue = string | number | boolean | null | JsonValue[] | JsonObject;
type JsonObject = { [key: string]: JsonValue };

type AdminAuditLog = {
  id: string;
  actor_id: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  metadata: JsonObject;
  created_at: string;
};

type AdminInvoiceEvent = {
  entity_id: string;
  action: string;
  metadata: JsonObject;
  created_at: string;
};

type AdminWorkspace = {
  courses: Course[];
  paths: AdminLearningPath[];
  pathCourses: PathCourse[];
  lessons: Lesson[];
  profiles: AdminProfile[];
  roles: AdminRole[];
  enrollments: AdminEnrollment[];
  sessions: LiveSession[];
  registrations: AdminRegistration[];
  invoices: AdminInvoice[];
  invoiceEvents: AdminInvoiceEvent[];
  auditLogs: AdminAuditLog[];
};

type AuthContext = {
  userId: string;
  profileId: string;
  email: string;
  emailVerified: boolean;
};

function normalizeRows<T>(rows: readonly DbRow[]): T[] {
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

async function requireAdmin(profileId: string): Promise<void> {
  const rows = await sql`
    select id
    from user_roles
    where user_id = ${profileId} and role = 'admin'
    limit 1
  `;
  if (!rows[0]) throw new Error("Administrator access is required.");
}

async function recordAdminChange(
  actorProfileId: string,
  action: string,
  entityType: string,
  entityId: string | null,
  metadata: JsonObject = {},
): Promise<void> {
  await sql`
    insert into audit_logs (actor_id, action, entity_type, entity_id, metadata)
    values (${actorProfileId}, ${action}, ${entityType}, ${entityId}, ${JSON.stringify(metadata)}::jsonb)
  `;
}

async function getSessionRecipients(sessionId: string) {
  return sql`
    select distinct p.id as user_id, u.email,
           coalesce(nullif(p.display_name, ''), u.name) as name
    from session_registrations r
    join profiles p on p.id = r.user_id
    join "user" u on u.id = p.user_id
    where r.session_id = ${sessionId}
      and btrim(u.email) <> ''
    order by u.email
  `;
}

async function getSessionCalendarEvent(sessionId: string) {
  const rows = await sql`
    select actor_id, metadata->>'google_calendar_event_id' as event_id
    from audit_logs
    where entity_type = 'live_sessions'
      and entity_id = ${sessionId}
      and metadata ? 'google_calendar_event_id'
    order by created_at desc
    limit 1
  `;
  const row = rows[0];
  return {
    actorId: typeof row?.["actor_id"] === "string" ? row["actor_id"] : null,
    eventId: typeof row?.["event_id"] === "string" ? row["event_id"] : null,
  };
}

async function getBootstrapAccess(context: AuthContext) {
  const bootstrapEmail = process.env["ADMIN_BOOTSTRAP_EMAIL"]?.trim().toLowerCase() ?? "";
  const rows = await sql`
    select
      exists (select 1 from user_roles where role = 'admin') as has_admin,
      exists (
        select 1 from user_roles
        where user_id = ${context.profileId} and role = 'admin'
      ) as is_admin
  `;
  const hasAdmin = Boolean(rows[0]?.["has_admin"]);

  return {
    hasAdmin,
    isAdmin: Boolean(rows[0]?.["is_admin"]),
    configured: Boolean(bootstrapEmail),
    eligible: Boolean(
      bootstrapEmail &&
      !hasAdmin &&
      (context.emailVerified || process.env["NODE_ENV"] !== "production") &&
      context.email.trim().toLowerCase() === bootstrapEmail,
    ),
  };
}

export const getAdminSetupStatus = createServerFn({ method: "GET" })
  .middleware([requireLocalAuth])
  .handler(async ({ context }) => {
    const access = await getBootstrapAccess(context);
    return {
      hasAdmin: access.hasAdmin,
      isAdmin: access.isAdmin,
      configured: access.configured,
      eligible: access.eligible,
      email: context.email || null,
    };
  });

export const bootstrapFirstAdmin = createServerFn({ method: "POST" })
  .middleware([requireLocalAuth])
  .handler(async ({ context }) => {
    const authContext = context as AuthContext;
    const bootstrapEmail = process.env["ADMIN_BOOTSTRAP_EMAIL"]?.trim().toLowerCase() ?? "";
    if (!bootstrapEmail) {
      throw new Error("Set ADMIN_BOOTSTRAP_EMAIL before setting up the first administrator.");
    }
    if (!authContext.emailVerified && process.env["NODE_ENV"] === "production") {
      throw new Error("Verify this account’s email before setting up the first administrator.");
    }
    if (authContext.email.trim().toLowerCase() !== bootstrapEmail) {
      throw new Error("This account is not authorized to set up the first administrator.");
    }

    await sql.begin(async (transaction) => {
      await transaction`select pg_advisory_xact_lock(68431972041)`;
      const currentAdmins = await transaction`
        select id from user_roles where role = 'admin' limit 1
      `;
      if (currentAdmins[0]) {
        throw new Error("An administrator has already been set up.");
      }

      await transaction`
        insert into user_roles (user_id, role)
        values (${authContext.profileId}, 'admin'), (${authContext.profileId}, 'instructor')
        on conflict (user_id, role) do nothing
      `;
      await transaction`
        insert into audit_logs (actor_id, action, entity_type, metadata)
        values (
          ${authContext.profileId},
          'BOOTSTRAP_FIRST_ADMIN',
          'user_roles',
          ${JSON.stringify({ profile_id: authContext.profileId })}::jsonb
        )
      `;
    });

    return { success: true };
  });

export const setUserRole = createServerFn({ method: "POST" })
  .middleware([requireLocalAuth])
  .validator((input) =>
    z
      .object({
        userId: z.string().uuid(),
        role: z.enum(["instructor", "learner"]),
        action: z.enum(["add", "remove"]),
      })
      .parse(input),
  )
  .handler(async ({ context, data }) => {
    await requireAdmin(context.profileId);
    if (data.action === "add") {
      await sql`
        insert into user_roles (user_id, role)
        values (${data.userId}, ${data.role})
        on conflict (user_id, role) do nothing
      `;
    } else {
      await sql`
        delete from user_roles
        where user_id = ${data.userId} and role = ${data.role}
      `;
    }
    await recordAdminChange(
      context.profileId,
      `ROLE_${data.action.toUpperCase()}`,
      "user_roles",
      data.userId,
      {
        role: data.role,
      },
    );
    return { success: true };
  });

export const getAdminWorkspace = createServerFn({ method: "GET" })
  .middleware([requireLocalAuth])
  .handler(async ({ context }): Promise<AdminWorkspace> => {
    await requireAdmin(context.profileId);
    const [
      courses,
      paths,
      pathCourses,
      lessons,
      profiles,
      roles,
      enrollments,
      sessions,
      registrations,
      invoices,
      invoiceEvents,
      auditLogs,
    ] = await Promise.all([
      sql`select * from courses order by title limit 1000`,
      sql`select * from learning_paths order by title limit 1000`,
      sql`select path_id, course_id, position, required from path_courses order by path_id, position limit 5000`,
      sql`select * from lessons order by course_id, position limit 2000`,
      sql`select id, display_name, headline, created_at from profiles order by display_name limit 2000`,
      sql`select user_id, role from user_roles limit 5000`,
      sql`select * from enrollments order by enrolled_at desc limit 5000`,
      sql`select * from live_sessions order by starts_at desc limit 1000`,
      sql`select * from session_registrations order by registered_at desc limit 5000`,
      sql`select * from invoice_requests order by created_at desc limit 2000`,
      sql`
        select entity_id, action, metadata, created_at
        from audit_logs
        where entity_type = 'invoice_requests'
          and action in ('INVOICE_ISSUED', 'INVOICE_PAYMENT_RECORDED', 'INVOICE_REMINDER_SENT')
        order by created_at desc
        limit 10000
      `,
      sql`
          select id, actor_id, action, entity_type, entity_id, metadata, created_at
          from audit_logs
          order by created_at desc
          limit 100
        `,
    ]);

    return {
      courses: normalizeRows<Course>(courses),
      paths: normalizeRows<AdminLearningPath>(paths),
      pathCourses: normalizeRows<PathCourse>(pathCourses),
      lessons: normalizeRows<Lesson>(lessons),
      profiles: normalizeRows<AdminProfile>(profiles),
      roles: normalizeRows<AdminRole>(roles),
      enrollments: normalizeRows<AdminEnrollment>(enrollments),
      sessions: normalizeRows<LiveSession>(sessions),
      registrations: normalizeRows<AdminRegistration>(registrations),
      invoices: normalizeRows<AdminInvoice>(invoices),
      invoiceEvents: normalizeRows<AdminInvoiceEvent>(invoiceEvents),
      auditLogs: normalizeRows<AdminAuditLog>(auditLogs),
    };
  });

const courseInput = z.object({
  id: z.string().uuid().optional(),
  slug: z
    .string()
    .min(2)
    .max(100)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  title: z.string().trim().min(2).max(160),
  subtitle: z.string().trim().min(2).max(240),
  description: z.string().trim().min(2).max(5000),
  category: z.string().trim().min(2).max(80),
  level: z.enum(["Beginner", "Intermediate", "Advanced"]),
  duration_minutes: z.number().int().positive().max(100000),
  price_cents: z.number().int().nonnegative().max(100000000),
  instructor_name: z.string().trim().min(2).max(120),
  instructor_role: z.string().trim().min(2).max(120),
  instructor_id: z.string().uuid().nullable(),
  art_key: z.enum([
    "lime",
    "violet",
    "orange",
    "blue",
    "pink",
    "auto",
    "photo-technology",
    "photo-design",
    "photo-business",
    "photo-learning",
  ]),
  skills: z.array(z.string().trim().min(1).max(80)).max(30),
  enrollment_access: z.enum(["open", "approval", "team"]),
  certificate_enabled: z.boolean(),
  published: z.boolean(),
});

const jsonValueSchema: z.ZodType<unknown> = z.lazy(() =>
  z.union([
    z.string(),
    z.number().finite(),
    z.boolean(),
    z.null(),
    z.array(jsonValueSchema),
    z.record(z.string(), jsonValueSchema),
  ]),
);

const lessonInput = z
  .object({
    id: z.string().uuid().optional(),
    course_id: z.string().uuid(),
    title: z.string().trim().min(2).max(160),
    summary: z.string().trim().min(2).max(1000),
    kind: z.enum(["text", "video", "resource", "exercise", "quiz"]),
    position: z.number().int().positive(),
    duration_minutes: z.number().int().positive().max(10000),
    content: z.record(z.string(), jsonValueSchema),
    is_preview: z.boolean(),
    published: z.boolean(),
  })
  .superRefine((data, context) => {
    const result = lessonContentSchemas[data.kind].safeParse(data.content);
    if (!result.success) {
      for (const issue of result.error.issues) {
        context.addIssue({
          code: "custom",
          path: ["content", ...issue.path],
          message: issue.message,
        });
      }
    }
  });

const learningPathInput = z.object({
  id: z.string().uuid().optional(),
  slug: z
    .string()
    .min(2)
    .max(100)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  title: z.string().trim().min(2).max(160),
  eyebrow: z.string().trim().min(2).max(120),
  description: z.string().trim().min(2).max(5000),
  outcome: z.string().trim().min(2).max(1000),
  level: z.enum(["Beginner", "Intermediate", "Advanced"]),
  art_key: z.enum(["auto", "photo-technology", "photo-design", "photo-business", "photo-learning"]),
  published: z.boolean(),
  courses: z
    .array(z.object({ course_id: z.string().uuid(), required: z.boolean() }))
    .max(100)
    .refine(
      (courses) => new Set(courses.map((course) => course.course_id)).size === courses.length,
      "A course can only appear once in a learning path.",
    ),
});

const sessionInput = z.object({
  id: z.string().uuid().optional(),
  course_id: z.string().uuid().nullable(),
  title: z.string().trim().min(2).max(160),
  description: z.string().trim().min(2).max(3000),
  host_name: z.string().trim().min(2).max(120),
  session_type: z.string().trim().min(2).max(80),
  starts_at: z.string().datetime(),
  duration_minutes: z.number().int().positive().max(10000),
  capacity: z.number().int().positive().max(100000),
  meeting_provider: z.string().trim().min(2).max(120),
  meeting_url: z.string().url().nullable(),
  published: z.boolean(),
});

const enrollmentInput = z.object({
  id: z.string().uuid().optional(),
  user_id: z.string().uuid(),
  course_id: z.string().uuid(),
  status: z.enum(["active", "completed", "suspended"]),
  completion_percent: z.number().int().min(0).max(100),
});

export const saveAdminCourse = createServerFn({ method: "POST" })
  .middleware([requireLocalAuth])
  .validator((input) => courseInput.parse(input))
  .handler(async ({ context, data }) => {
    await requireAdmin(context.profileId);
    const result = data.id
      ? await sql`
          update courses set
            slug=${data.slug}, title=${data.title}, subtitle=${data.subtitle},
            description=${data.description}, category=${data.category}, level=${data.level},
            duration_minutes=${data.duration_minutes}, price_cents=${data.price_cents},
            instructor_name=${data.instructor_name}, instructor_role=${data.instructor_role},
            instructor_id=${data.instructor_id}, art_key=${data.art_key}, skills=${data.skills},
            enrollment_access=${data.enrollment_access}, certificate_enabled=${data.certificate_enabled},
            published=${data.published}, updated_at=now()
          where id=${data.id}
          returning id
        `
      : await sql`
          insert into courses (
            slug,title,subtitle,description,category,level,duration_minutes,price_cents,
            instructor_name,instructor_role,instructor_id,art_key,skills,enrollment_access,
            certificate_enabled,published
          ) values (
            ${data.slug},${data.title},${data.subtitle},${data.description},${data.category},
            ${data.level},${data.duration_minutes},${data.price_cents},${data.instructor_name},
            ${data.instructor_role},${data.instructor_id},${data.art_key},${data.skills},
            ${data.enrollment_access},${data.certificate_enabled},${data.published}
          )
          returning id
        `;
    const id = result[0]?.["id"];
    if (typeof id !== "string") throw new Error("The course could not be saved.");
    await recordAdminChange(context.profileId, data.id ? "UPDATE" : "INSERT", "courses", id);
    return { id };
  });

export const saveAdminLesson = createServerFn({ method: "POST" })
  .middleware([requireLocalAuth])
  .validator((input) => lessonInput.parse(input))
  .handler(async ({ context, data }) => {
    await requireAdmin(context.profileId);
    const content = JSON.stringify(data.content);
    const result = data.id
      ? await sql`
          update lessons set
            course_id=${data.course_id}, title=${data.title}, summary=${data.summary},
            kind=${data.kind}, position=${data.position}, duration_minutes=${data.duration_minutes},
            content=${content}::jsonb, is_preview=${data.is_preview}, published=${data.published}
          where id=${data.id}
          returning id
        `
      : await sql`
          insert into lessons (
            course_id,title,summary,kind,position,duration_minutes,content,is_preview,published
          ) values (
            ${data.course_id},${data.title},${data.summary},${data.kind},${data.position},
            ${data.duration_minutes},${content}::jsonb,${data.is_preview},${data.published}
          )
          returning id
        `;
    const id = result[0]?.["id"];
    if (typeof id !== "string") throw new Error("The lesson could not be saved.");
    await recordAdminChange(context.profileId, data.id ? "UPDATE" : "INSERT", "lessons", id);
    return { id };
  });

export const saveAdminLearningPath = createServerFn({ method: "POST" })
  .middleware([requireLocalAuth])
  .validator((input) => learningPathInput.parse(input))
  .handler(async ({ context, data }) => {
    await requireAdmin(context.profileId);

    await sql.begin(async (transaction) => {
      const courseRows: DbRow[] = [];
      for (const course of data.courses) {
        const rows = await transaction`
          select id, published from courses where id = ${course.course_id}
        `;
        const foundCourse = rows[0];
        if (!foundCourse) throw new Error("Every learning path course must exist in the academy.");
        courseRows.push(foundCourse);
      }
      if (
        data.published &&
        (!courseRows.length || courseRows.some((course) => course["published"] !== true))
      ) {
        throw new Error("Add and publish every learning path course before publishing the path.");
      }

      const result = data.id
        ? await transaction`
            update learning_paths set
              slug=${data.slug}, title=${data.title}, eyebrow=${data.eyebrow},
              description=${data.description}, outcome=${data.outcome}, level=${data.level},
              art_key=${data.art_key}, published=${data.published}
            where id=${data.id}
            returning id
          `
        : await transaction`
            insert into learning_paths (
              slug, title, eyebrow, description, outcome, level, art_key, published
            ) values (
              ${data.slug}, ${data.title}, ${data.eyebrow}, ${data.description},
              ${data.outcome}, ${data.level}, ${data.art_key}, ${data.published}
            )
            returning id
          `;
      const pathId = result[0]?.["id"];
      if (typeof pathId !== "string") throw new Error("The learning path could not be saved.");

      await transaction`delete from path_courses where path_id = ${pathId}`;
      for (const [index, course] of data.courses.entries()) {
        await transaction`
          insert into path_courses (path_id, course_id, position, required)
          values (${pathId}, ${course.course_id}, ${index + 1}, ${course.required})
        `;
      }
      await transaction`
        insert into audit_logs (actor_id, action, entity_type, entity_id, metadata)
        values (
          ${context.profileId},
          ${data.id ? "UPDATE" : "INSERT"},
          'learning_paths',
          ${pathId},
          ${JSON.stringify({ courses: data.courses.length, published: data.published })}::jsonb
        )
      `;
    });

    return { success: true };
  });

export const saveAdminSession = createServerFn({ method: "POST" })
  .middleware([requireLocalAuth])
  .validator((input) => sessionInput.parse(input))
  .handler(async ({ context, data }) => {
    await requireAdmin(context.profileId);
    const previousRows = data.id
      ? await sql`select meeting_url from live_sessions where id = ${data.id}`
      : [];
    if (data.id && !previousRows[0]) throw new Error("The live session no longer exists.");

    const calendarEvent = data.id ? await getSessionCalendarEvent(data.id) : null;
    if (calendarEvent?.eventId && calendarEvent.actorId !== context.profileId) {
      throw new Error(
        "Only the administrator who connected this Google Calendar can sync this session's event.",
      );
    }
    const usesGoogleMeet = data.meeting_provider.trim().toLowerCase() === "google meet";
    if (calendarEvent?.eventId && !usesGoogleMeet) {
      throw new Error("Cancel the linked Google Meet event before changing its meeting provider.");
    }

    const createMeet =
      usesGoogleMeet &&
      !data.meeting_url &&
      !previousRows[0]?.["meeting_url"] &&
      !calendarEvent?.eventId;
    const meetEvent = createMeet
      ? await createGoogleMeetEvent({
          title: data.title,
          description: data.description,
          hostName: data.host_name,
          startsAt: data.starts_at,
          durationMinutes: data.duration_minutes,
        })
      : null;

    let savedId: string;
    try {
      savedId = await sql.begin(async (transaction) => {
        const existingMeetingUrl = previousRows[0]?.["meeting_url"];
        const meetingUrl =
          meetEvent?.meetingUrl ??
          (calendarEvent?.eventId && !data.meeting_url
            ? typeof existingMeetingUrl === "string"
              ? existingMeetingUrl
              : null
            : data.meeting_url);
        const meetingProvider = meetEvent ? "Google Meet" : data.meeting_provider;
        const result = data.id
          ? await transaction`
          update live_sessions set
            course_id=${data.course_id}, title=${data.title}, description=${data.description},
            host_name=${data.host_name}, session_type=${data.session_type}, starts_at=${data.starts_at},
            duration_minutes=${data.duration_minutes}, capacity=${data.capacity},
            meeting_provider=${meetingProvider}, meeting_url=${meetingUrl},
            published=${data.published}
          where id=${data.id}
          returning id
        `
          : await transaction`
          insert into live_sessions (
            course_id,title,description,host_name,session_type,starts_at,duration_minutes,
            capacity,meeting_provider,meeting_url,published
          ) values (
            ${data.course_id},${data.title},${data.description},${data.host_name},
            ${data.session_type},${data.starts_at},${data.duration_minutes},${data.capacity},
            ${meetingProvider},${meetingUrl},${data.published}
          )
          returning id
        `;
        const id = result[0]?.["id"];
        if (typeof id !== "string") throw new Error("The live session could not be saved.");
        await transaction`
          insert into audit_logs (actor_id, action, entity_type, entity_id, metadata)
          values (
            ${context.profileId},
            ${data.id ? "UPDATE" : "INSERT"},
            'live_sessions',
            ${id},
            ${JSON.stringify(
              meetEvent
                ? { google_calendar_event_id: meetEvent.eventId }
                : calendarEvent?.eventId
                  ? { google_calendar_event_id: calendarEvent.eventId }
                  : {},
            )}::jsonb
          )
        `;
        return id;
      });
    } catch (error) {
      if (meetEvent) {
        try {
          await deleteGoogleMeetEvent(meetEvent.eventId);
        } catch {
          throw new Error(
            "The live session could not be saved and Google Calendar could not remove its new event. Please remove it from Google Calendar.",
          );
        }
      }
      throw error;
    }

    if (calendarEvent?.eventId && usesGoogleMeet) {
      try {
        await updateGoogleMeetEvent(calendarEvent.eventId, {
          title: data.title,
          description: data.description,
          hostName: data.host_name,
          startsAt: data.starts_at,
          durationMinutes: data.duration_minutes,
        });
      } catch (error) {
        const detail =
          error instanceof Error ? error.message : "Google Calendar rejected the update.";
        throw new Error(
          `The live session was saved, but its Google Calendar event was not updated. ${detail}`,
        );
      }
    }
    return { id: savedId };
  });

const sessionNoticeInput = z.object({ id: z.string().uuid() });

export const sendAdminSessionReminder = createServerFn({ method: "POST" })
  .middleware([requireLocalAuth])
  .validator((input) => sessionNoticeInput.parse(input))
  .handler(async ({ context, data }) => {
    await requireAdmin(context.profileId);
    const sessions = await sql`
      select title, starts_at, meeting_url from live_sessions where id = ${data.id}
    `;
    const session = sessions[0];
    if (!session) throw new Error("The live session no longer exists.");
    const recipients = await getSessionRecipients(data.id);
    if (!recipients.length) throw new Error("No learners are registered for this session.");

    const startsAt = new Intl.DateTimeFormat("en-US", {
      dateStyle: "full",
      timeStyle: "short",
    }).format(new Date(String(session["starts_at"])));
    const meetingUrl =
      typeof session["meeting_url"] === "string" ? `\nJoin: ${session["meeting_url"]}` : "";
    const results = await Promise.allSettled(
      recipients.map((recipient) =>
        sendOperationalEmail(
          String(recipient["email"]),
          `Reminder: ${String(session["title"])}`,
          `Hello ${String(recipient["name"])},\n\nThis is a reminder for ${String(session["title"])} on ${startsAt}.${meetingUrl}\n\nWe look forward to seeing you.`,
        ),
      ),
    );
    const sent = results.filter((result) => result.status === "fulfilled").length;
    await recordAdminChange(context.profileId, "REMINDER_SENT", "live_sessions", data.id, {
      sent,
      total: recipients.length,
    });
    if (sent !== recipients.length) {
      throw new Error(`Sent reminders to ${sent} of ${recipients.length} registered learners.`);
    }
    return { sent };
  });

export const cancelAndNotifyAdminSession = createServerFn({ method: "POST" })
  .middleware([requireLocalAuth])
  .validator((input) => sessionNoticeInput.parse(input))
  .handler(async ({ context, data }) => {
    await requireAdmin(context.profileId);
    const sessions = await sql`
      select title, starts_at, published
      from live_sessions
      where id = ${data.id}
    `;
    const session = sessions[0];
    if (!session) throw new Error("The live session no longer exists.");
    const recipients = await getSessionRecipients(data.id);
    if (!session["published"] && !recipients.length) {
      throw new Error("No registered learners are available to notify.");
    }
    if (recipients.length && !isOperationalEmailConfigured()) {
      throw new Error("Configure SMTP before sending cancellation notices to registered learners.");
    }

    const calendarEvent = await getSessionCalendarEvent(data.id);
    if (calendarEvent.eventId && calendarEvent.actorId !== context.profileId) {
      throw new Error(
        "Only the administrator who connected this Google Calendar can cancel its event.",
      );
    }
    if (calendarEvent.eventId) await deleteGoogleMeetEvent(calendarEvent.eventId);

    await sql.begin(async (transaction) => {
      await transaction`
        update live_sessions
        set published = false,
            meeting_url = case
              when ${Boolean(calendarEvent.eventId)} then null
              else meeting_url
            end
        where id = ${data.id}
      `;
      await transaction`
        insert into audit_logs (actor_id, action, entity_type, entity_id, metadata)
        values (
          ${context.profileId},
          'SESSION_CANCELLED',
          'live_sessions',
          ${data.id},
          ${JSON.stringify(calendarEvent.eventId ? { google_calendar_event_id: null } : {})}::jsonb
        )
      `;
    });

    const startsAt = new Intl.DateTimeFormat("en-US", {
      dateStyle: "full",
      timeStyle: "short",
    }).format(new Date(String(session["starts_at"])));
    const results = await Promise.allSettled(
      recipients.map((recipient) =>
        sendOperationalEmail(
          String(recipient["email"]),
          `Cancelled: ${String(session["title"])}`,
          `Hello ${String(recipient["name"])},\n\nThe session ${String(session["title"])} scheduled for ${startsAt} has been cancelled by the academy. We apologize for the change.`,
        ),
      ),
    );
    const sent = results.filter((result) => result.status === "fulfilled").length;
    const failed = results.filter((result) => result.status === "rejected");
    await recordAdminChange(
      context.profileId,
      "CANCELLATION_NOTICES_SENT",
      "live_sessions",
      data.id,
      {
        sent,
        total: recipients.length,
        failed: failed.length,
      },
    );
    if (sent !== recipients.length) {
      const firstFailure = failed[0];
      const reason =
        firstFailure?.status === "rejected" && firstFailure.reason instanceof Error
          ? ` First delivery error: ${firstFailure.reason.message}`
          : "";
      throw new Error(
        `The session was cancelled, but notices were sent to ${sent} of ${recipients.length} learners.${reason}`,
      );
    }
    return { sent };
  });

export const getGoogleCalendarConnection = createServerFn({ method: "GET" })
  .middleware([requireLocalAuth])
  .handler(async ({ context }) => {
    await requireAdmin(context.profileId);
    return getGoogleCalendarConnectionStatus();
  });

export const saveAdminEnrollment = createServerFn({ method: "POST" })
  .middleware([requireLocalAuth])
  .validator((input) => enrollmentInput.parse(input))
  .handler(async ({ context, data }) => {
    await requireAdmin(context.profileId);
    const completedAt = data.status === "completed" ? new Date().toISOString() : null;
    const result = data.id
      ? await sql`
          update enrollments set
            user_id=${data.user_id}, course_id=${data.course_id}, status=${data.status},
            completion_percent=${data.completion_percent}, completed_at=${completedAt}
          where id=${data.id}
          returning id
        `
      : await sql`
          insert into enrollments (user_id,course_id,status,completion_percent,completed_at)
          values (${data.user_id},${data.course_id},${data.status},${data.completion_percent},${completedAt})
          on conflict (user_id,course_id) do update set
            status=excluded.status,
            completion_percent=excluded.completion_percent,
            completed_at=excluded.completed_at
          returning id
        `;
    const id = result[0]?.["id"];
    if (typeof id !== "string") throw new Error("The enrollment could not be saved.");
    await recordAdminChange(context.profileId, data.id ? "UPDATE" : "UPSERT", "enrollments", id);
    return { id };
  });

export const setAdminRegistrationAttendance = createServerFn({ method: "POST" })
  .middleware([requireLocalAuth])
  .validator((input) => z.object({ id: z.string().uuid(), attended: z.boolean() }).parse(input))
  .handler(async ({ context, data }) => {
    await requireAdmin(context.profileId);
    const rows = await sql`
      update session_registrations
      set attended_at=${data.attended ? new Date().toISOString() : null}
      where id=${data.id}
      returning id
    `;
    if (!rows[0]) throw new Error("Attendance could not be updated.");
    await recordAdminChange(
      context.profileId,
      "ATTENDANCE_UPDATED",
      "session_registrations",
      data.id,
      {
        attended: data.attended,
      },
    );
    return { success: true };
  });

export const setAdminInvoiceStatus = createServerFn({ method: "POST" })
  .middleware([requireLocalAuth])
  .validator((input) =>
    z
      .object({
        id: z.string().uuid(),
        status: z.enum(["new", "in_review", "approved", "declined", "fulfilled"]),
      })
      .parse(input),
  )
  .handler(async ({ context, data }) => {
    await requireAdmin(context.profileId);
    const rows = await sql`
      update invoice_requests set status=${data.status}
      where id=${data.id}
      returning id
    `;
    if (!rows[0]) throw new Error("The invoice request status could not be updated.");
    await recordAdminChange(context.profileId, "STATUS_UPDATED", "invoice_requests", data.id, {
      status: data.status,
    });
    return { success: true };
  });

const invoiceIssueMetadataSchema = z.object({
  invoice_number: z.string().min(1),
  unit_price_cents: z.number().int().positive(),
  months: z.number().int().positive(),
  amount_due_cents: z.number().int().positive(),
  currency: z.enum(["GHS", "USD"]),
  issued_at: z.string().datetime(),
  due_at: z.string().datetime(),
});

async function getIssuedInvoice(invoiceId: string) {
  const rows = await sql`
    select metadata
    from audit_logs
    where entity_type = 'invoice_requests'
      and entity_id = ${invoiceId}
      and action = 'INVOICE_ISSUED'
    order by created_at desc
    limit 1
  `;
  const parsed = invoiceIssueMetadataSchema.safeParse(rows[0]?.["metadata"]);
  if (!parsed.success)
    throw new Error("Issue an invoice before recording payment or sending reminders.");
  return parsed.data;
}

export const issueAdminInvoice = createServerFn({ method: "POST" })
  .middleware([requireLocalAuth])
  .validator((input) =>
    z
      .object({
        id: z.string().uuid(),
        months: z.number().int().min(1).max(24),
        dueDays: z.number().int().min(1).max(90),
      })
      .parse(input),
  )
  .handler(async ({ context, data }) => {
    await requireAdmin(context.profileId);
    const requestRows = await sql`
      select company_name, work_email, seats
      from invoice_requests
      where id = ${data.id}
    `;
    const request = requestRows[0];
    if (!request) throw new Error("The invoice request no longer exists.");

    const issuedAt = new Date();
    const dueAt = new Date(issuedAt.getTime() + data.dueDays * 86400000);
    const unitPriceCents = 4900;
    const amountDueCents = Number(request["seats"]) * unitPriceCents * data.months;
    if (!Number.isSafeInteger(amountDueCents) || amountDueCents <= 0) {
      throw new Error("The calculated invoice amount is invalid.");
    }
    const invoiceNumber = `EL-${issuedAt.getUTCFullYear()}-${data.id.slice(0, 8).toUpperCase()}`;
    const metadata = {
      invoice_number: invoiceNumber,
      unit_price_cents: unitPriceCents,
      months: data.months,
      amount_due_cents: amountDueCents,
      currency: "GHS" as const,
      issued_at: issuedAt.toISOString(),
      due_at: dueAt.toISOString(),
    };

    await sql.begin(async (transaction) => {
      const requestLock = await transaction`
        select id from invoice_requests where id = ${data.id} for update
      `;
      if (!requestLock[0]) throw new Error("The invoice request no longer exists.");
      const existing = await transaction`
        select id from audit_logs
        where entity_type = 'invoice_requests'
          and entity_id = ${data.id}
          and action = 'INVOICE_ISSUED'
        limit 1
      `;
      if (existing[0]) throw new Error("An invoice has already been issued for this request.");
      await transaction`
        update invoice_requests
        set status = 'fulfilled'
        where id = ${data.id}
      `;
      await transaction`
        insert into audit_logs (actor_id, action, entity_type, entity_id, metadata)
        values (
          ${context.profileId},
          'INVOICE_ISSUED',
          'invoice_requests',
          ${data.id},
          ${JSON.stringify(metadata)}::jsonb
        )
      `;
    });
    return {
      ...metadata,
      company_name: String(request["company_name"]),
      work_email: String(request["work_email"]),
    };
  });

export const recordAdminInvoicePayment = createServerFn({ method: "POST" })
  .middleware([requireLocalAuth])
  .validator((input) =>
    z
      .object({
        id: z.string().uuid(),
        amountPaidCents: z.number().int().nonnegative(),
      })
      .parse(input),
  )
  .handler(async ({ context, data }) => {
    await requireAdmin(context.profileId);
    const invoice = await getIssuedInvoice(data.id);
    if (data.amountPaidCents > invoice.amount_due_cents) {
      throw new Error("The amount paid cannot exceed the invoice total.");
    }
    const paymentStatus =
      data.amountPaidCents === invoice.amount_due_cents
        ? "paid"
        : data.amountPaidCents > 0
          ? "partially_paid"
          : "unpaid";
    await recordAdminChange(
      context.profileId,
      "INVOICE_PAYMENT_RECORDED",
      "invoice_requests",
      data.id,
      {
        amount_paid_cents: data.amountPaidCents,
        payment_status: paymentStatus,
      },
    );
    return { paymentStatus };
  });

export const sendAdminInvoiceReminder = createServerFn({ method: "POST" })
  .middleware([requireLocalAuth])
  .validator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ context, data }) => {
    await requireAdmin(context.profileId);
    const invoice = await getIssuedInvoice(data.id);
    const requestRows = await sql`
      select company_name, work_email
      from invoice_requests
      where id = ${data.id}
    `;
    const request = requestRows[0];
    if (!request) throw new Error("The invoice request no longer exists.");
    const paymentRows = await sql`
      select metadata
      from audit_logs
      where entity_type = 'invoice_requests'
        and entity_id = ${data.id}
        and action = 'INVOICE_PAYMENT_RECORDED'
      order by created_at desc
      limit 1
    `;
    const paymentMetadataSchema = z.object({
      amount_paid_cents: z.number().int().nonnegative(),
    });
    const paymentMetadata = paymentRows[0]?.["metadata"];
    const parsedPayment = paymentMetadataSchema.safeParse(paymentMetadata);
    if (paymentRows[0] && !parsedPayment.success) {
      throw new Error("The stored payment record is invalid; contact a database administrator.");
    }
    const amountPaid = parsedPayment.success ? parsedPayment.data.amount_paid_cents : 0;
    if (amountPaid > invoice.amount_due_cents) {
      throw new Error("The stored payment amount exceeds the invoice total; contact support.");
    }
    const balanceCents = invoice.amount_due_cents - amountPaid;
    if (balanceCents <= 0) throw new Error("This invoice is already paid.");
    if (!isOperationalEmailConfigured()) {
      throw new Error("Configure SMTP before sending invoice payment reminders.");
    }

    const balance = formatCurrency(balanceCents, invoice.currency);
    const dueDate = new Intl.DateTimeFormat("en-US", { dateStyle: "long" }).format(
      new Date(invoice.due_at),
    );
    await sendOperationalEmail(
      String(request["work_email"]),
      `Payment reminder: invoice ${invoice.invoice_number}`,
      `Hello,\n\nThis is a reminder that invoice ${invoice.invoice_number} for ${String(request["company_name"])} has an outstanding balance of ${balance}, due ${dueDate}.\n\nPlease contact the academy administrator if you need a copy of the invoice or have already arranged payment.`,
    );
    await recordAdminChange(
      context.profileId,
      "INVOICE_REMINDER_SENT",
      "invoice_requests",
      data.id,
      {
        balance_cents: balanceCents,
        sent_to: String(request["work_email"]),
      },
    );
    return { success: true };
  });
