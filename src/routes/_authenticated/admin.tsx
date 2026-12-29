import { createFileRoute, Link, Outlet, useLocation } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { cloneElement, useState, type FormEvent, type ReactElement, type ReactNode } from "react";
import {
  ArrowDownToLine,
  ArrowDown,
  ArrowUp,
  BookOpen,
  CalendarDays,
  Check,
  ClipboardList,
  GraduationCap,
  Layers3,
  LoaderCircle,
  Plus,
  ReceiptText,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { authClient } from "@/lib/auth-client";
import { GOOGLE_CALENDAR_EVENTS_SCOPE } from "@/lib/google-calendar-constants";
import {
  formatCurrency,
  formatPrice,
  type CourseCoverKey,
  type Lesson,
  type LessonContent,
} from "@/lib/academy-types";
import {
  getGoogleCalendarConnection,
  getAdminWorkspace,
  cancelAndNotifyAdminSession,
  issueAdminInvoice,
  recordAdminInvoicePayment,
  saveAdminCourse,
  saveAdminEnrollment,
  saveAdminLearningPath,
  saveAdminLesson,
  saveAdminSession,
  sendAdminSessionReminder,
  sendAdminInvoiceReminder,
  setAdminInvoiceStatus,
  setAdminRegistrationAttendance,
  setUserRole,
} from "@/lib/admin.functions";

type AdminData = Awaited<ReturnType<typeof getAdminWorkspace>>;
type Section =
  | "overview"
  | "courses"
  | "paths"
  | "lessons"
  | "learners"
  | "enrollments"
  | "sessions"
  | "reports"
  | "invoices"
  | "activity";
type Runner = (run: () => Promise<unknown>, successMessage: string) => void;

const sections: { id: Section; label: string; icon: typeof BookOpen }[] = [
  { id: "overview", label: "Overview", icon: ClipboardList },
  { id: "courses", label: "Courses", icon: BookOpen },
  { id: "paths", label: "Learning paths", icon: Layers3 },
  { id: "lessons", label: "Lessons", icon: GraduationCap },
  { id: "learners", label: "Learners", icon: Users },
  { id: "enrollments", label: "Enrollments", icon: ClipboardList },
  { id: "sessions", label: "Live sessions", icon: CalendarDays },
  { id: "reports", label: "Reports", icon: ArrowDownToLine },
  { id: "invoices", label: "Invoice requests", icon: ReceiptText },
  { id: "activity", label: "Activity log", icon: ClipboardList },
];

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({
    meta: [
      { title: "Academy administration — Elevate Learning" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AdminRoute,
});

function AdminRoute() {
  const location = useLocation();
  return location.pathname === "/admin/setup" ? <Outlet /> : <AdminPage />;
}

function AdminPage() {
  const [section, setSection] = useState<Section>("overview");
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { data, isLoading, error } = useQuery({
    queryKey: ["admin-workspace"],
    queryFn: () => getAdminWorkspace(),
    enabled: Boolean(user),
    retry: false,
  });
  const mutation = useMutation({
    mutationFn: ({ run }: { run: () => Promise<unknown>; successMessage: string }) => run(),
    onSuccess: (_result, variables) => {
      toast.success(variables.successMessage);
    },
    onError: (reason: Error) => toast.error(reason.message || "The change could not be saved."),
    onSettled: async () => {
      await queryClient.invalidateQueries({ queryKey: ["admin-workspace"] });
    },
  });
  const run: Runner = (action, successMessage) => mutation.mutate({ run: action, successMessage });

  if (isLoading || (!data && !error)) {
    return (
      <div className="container-wide grid min-h-[65vh] place-items-center">
        <LoaderCircle className="size-8 animate-spin text-primary" />
      </div>
    );
  }
  if (error || !data) {
    return (
      <div className="container-wide flex min-h-[65vh] flex-col justify-center py-16">
        <p className="eyebrow text-primary">Restricted workspace</p>
        <h1 className="mt-5 font-display text-5xl font-semibold tracking-tight">
          Administrator access required.
        </h1>
        <p className="mt-4 max-w-xl text-muted-foreground">
          Sign in with an academy administrator account to manage courses, learners, sessions and
          billing requests.
        </p>
        <Button asChild className="mt-7 w-fit rounded-none" variant="outline">
          <Link to="/admin/setup">First administrator setup</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="container-wide py-10 lg:py-14">
      <header className="flex flex-col justify-between gap-6 border-b border-border pb-8 md:flex-row md:items-end">
        <div>
          <p className="eyebrow text-primary">Elevate Learning</p>
          <h1 className="mt-4 font-display text-5xl font-semibold tracking-[-0.06em] md:text-7xl">
            ACADEMY
            <br className="md:hidden" /> ADMIN.
          </h1>
          <p className="mt-4 max-w-2xl text-muted-foreground">
            Manage learning content, learner access, live delivery and team purchase requests.
          </p>
        </div>
        <div className="text-sm text-muted-foreground">
          Signed in as <span className="font-medium text-foreground">{user?.email}</span>
        </div>
      </header>
      <div className="mt-8 grid gap-8 lg:grid-cols-[230px_minmax(0,1fr)]">
        <nav
          aria-label="Academy administration"
          className="flex gap-2 overflow-x-auto lg:flex-col lg:overflow-visible"
        >
          {sections.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setSection(id)}
              aria-current={section === id ? "page" : undefined}
              className={`flex shrink-0 items-center gap-3 border px-4 py-3 text-left text-sm transition-colors ${section === id ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-muted-foreground hover:text-foreground"}`}
            >
              <Icon className="size-4" />
              {label}
            </button>
          ))}
        </nav>
        <main className="min-w-0">
          {section === "overview" && <Overview data={data} onNavigate={setSection} />}
          {section === "courses" && (
            <CoursesPanel
              courses={data.courses}
              lessons={data.lessons}
              enrollments={data.enrollments}
              run={run}
            />
          )}
          {section === "paths" && <LearningPathsPanel data={data} run={run} />}
          {section === "lessons" && (
            <LessonsPanel courses={data.courses} lessons={data.lessons} run={run} />
          )}
          {section === "learners" && <LearnersPanel data={data} run={run} />}
          {section === "enrollments" && <EnrollmentsPanel data={data} run={run} />}
          {section === "sessions" && <SessionsPanel data={data} run={run} />}
          {section === "reports" && <ReportsPanel data={data} />}
          {section === "invoices" && <InvoicesPanel data={data} run={run} />}
          {section === "activity" && <ActivityPanel data={data} />}
        </main>
      </div>
    </div>
  );
}

function Overview({
  data,
  onNavigate,
}: {
  data: AdminData;
  onNavigate: (section: Section) => void;
}) {
  const metrics = [
    {
      label: "Published courses",
      value: data.courses.filter((course) => course.published).length,
      section: "courses" as const,
      icon: BookOpen,
    },
    {
      label: "Learner accounts",
      value: data.profiles.length,
      section: "learners" as const,
      icon: Users,
    },
    {
      label: "Active enrollments",
      value: data.enrollments.filter((item) => item.status === "active").length,
      section: "enrollments" as const,
      icon: GraduationCap,
    },
    {
      label: "Open invoice requests",
      value: data.invoices.filter((item) => item.status === "new" || item.status === "in_review")
        .length,
      section: "invoices" as const,
      icon: ReceiptText,
    },
  ];
  return (
    <section>
      <PanelHeading eyebrow="Workspace at a glance" title="Academy overview" />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map(({ label, value, section, icon: Icon }) => (
          <button
            type="button"
            key={label}
            onClick={() => onNavigate(section)}
            className="border border-border bg-card p-5 text-left hover:border-primary"
          >
            <Icon className="size-5 text-primary" />
            <p className="mt-6 font-display text-4xl font-semibold">{value}</p>
            <p className="mt-2 text-sm text-muted-foreground">{label}</p>
          </button>
        ))}
      </div>
      <div className="mt-8 grid gap-6 xl:grid-cols-2">
        <div className="border border-border bg-card">
          <h2 className="border-b border-border px-5 py-4 font-display text-xl font-semibold">
            Recent enrollments
          </h2>
          {data.enrollments.slice(0, 5).map((enrollment) => {
            const learner = data.profiles.find((profile) => profile.id === enrollment.user_id);
            const course = data.courses.find((item) => item.id === enrollment.course_id);
            return (
              <div
                key={enrollment.id}
                className="flex items-center justify-between gap-4 border-b border-border px-5 py-4 last:border-0"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">
                    {learner?.display_name ?? "Unknown learner"}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {course?.title ?? "Course unavailable"}
                  </p>
                </div>
                <span className="shrink-0 text-xs text-muted-foreground">
                  {enrollment.completion_percent}%
                </span>
              </div>
            );
          })}
          {data.enrollments.length === 0 && (
            <p className="p-5 text-sm text-muted-foreground">No enrollments yet.</p>
          )}
        </div>
        <div className="border border-border bg-card">
          <h2 className="border-b border-border px-5 py-4 font-display text-xl font-semibold">
            Next live sessions
          </h2>
          {data.sessions
            .filter((session) => new Date(session.starts_at).getTime() >= Date.now())
            .sort((a, b) => a.starts_at.localeCompare(b.starts_at))
            .slice(0, 5)
            .map((session) => (
              <div
                key={session.id}
                className="flex items-center justify-between gap-4 border-b border-border px-5 py-4 last:border-0"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{session.title}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {formatDate(session.starts_at)}
                  </p>
                </div>
                <span className="shrink-0 text-xs text-muted-foreground">
                  {
                    data.registrations.filter(
                      (registration) => registration.session_id === session.id,
                    ).length
                  }{" "}
                  registered
                </span>
              </div>
            ))}
          {data.sessions.filter((session) => new Date(session.starts_at).getTime() >= Date.now())
            .length === 0 && (
            <p className="p-5 text-sm text-muted-foreground">No upcoming sessions scheduled.</p>
          )}
        </div>
      </div>
    </section>
  );
}

type CourseDraft = {
  slug: string;
  title: string;
  subtitle: string;
  description: string;
  category: string;
  level: "Beginner" | "Intermediate" | "Advanced";
  duration_minutes: number;
  price_cents: number;
  instructor_name: string;
  instructor_role: string;
  art_key: string;
  skills: string;
  enrollment_access: "open" | "approval" | "team";
  certificate_enabled: boolean;
  published: boolean;
};
const emptyCourse = (): CourseDraft => ({
  slug: "",
  title: "",
  subtitle: "",
  description: "",
  category: "",
  level: "Beginner",
  duration_minutes: 60,
  price_cents: 0,
  instructor_name: "",
  instructor_role: "",
  art_key: "auto",
  skills: "",
  enrollment_access: "open",
  certificate_enabled: true,
  published: false,
});
function isArtKey(value: string): value is AdminData["courses"][number]["art_key"] {
  return [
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
  ].includes(value);
}

function CoursesPanel({
  courses,
  lessons,
  enrollments,
  run,
}: {
  courses: AdminData["courses"];
  lessons: AdminData["lessons"];
  enrollments: AdminData["enrollments"];
  run: Runner;
}) {
  const [draft, setDraft] = useState<CourseDraft>(emptyCourse);
  const [editing, setEditing] = useState<string | null>(null);
  function edit(course: AdminData["courses"][number]) {
    setEditing(course.id);
    setDraft({
      ...course,
      art_key:
        isArtKey(course.art_key) && course.art_key.startsWith("photo-") ? course.art_key : "auto",
      skills: course.skills.join(", "),
    });
  }
  function submit(event: FormEvent) {
    event.preventDefault();
    if (!isArtKey(draft.art_key)) {
      toast.error("Choose a supported course art color.");
      return;
    }
    const course = courses.find((item) => item.id === editing);
    run(
      () =>
        saveAdminCourse({
          data: {
            ...(editing ? { id: editing } : {}),
            ...draft,
            instructor_id: course?.instructor_id ?? null,
            skills: draft.skills
              .split(",")
              .map((skill) => skill.trim())
              .filter(Boolean),
          },
        }),
      editing ? "Course updated." : "Course created.",
    );
    setEditing(null);
    setDraft(emptyCourse());
  }
  return (
    <section>
      <PanelHeading eyebrow="Catalogue" title="Courses" detail={`${courses.length} courses`} />
      <form onSubmit={submit} className="mb-8 border border-border bg-card p-5 md:p-7">
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-display text-xl font-semibold">
            {editing ? "Edit course" : "Create a course"}
          </h2>
          {editing && (
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setEditing(null);
                setDraft(emptyCourse());
              }}
            >
              Cancel edit
            </Button>
          )}
        </div>
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <Field label="Course title">
            <input
              required
              value={draft.title}
              onChange={(e) => setDraft({ ...draft, title: e.target.value })}
            />
          </Field>
          <Field label="Slug">
            <input
              required
              pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
              value={draft.slug}
              onChange={(e) => setDraft({ ...draft, slug: e.target.value })}
            />
          </Field>
          <Field label="Subtitle">
            <input
              required
              value={draft.subtitle}
              onChange={(e) => setDraft({ ...draft, subtitle: e.target.value })}
            />
          </Field>
          <Field label="Category">
            <input
              required
              value={draft.category}
              onChange={(e) => setDraft({ ...draft, category: e.target.value })}
            />
          </Field>
          <Field label="Instructor">
            <input
              required
              value={draft.instructor_name}
              onChange={(e) => setDraft({ ...draft, instructor_name: e.target.value })}
            />
          </Field>
          <Field label="Instructor role">
            <input
              required
              value={draft.instructor_role}
              onChange={(e) => setDraft({ ...draft, instructor_role: e.target.value })}
            />
          </Field>
          <Field label="Level">
            <select
              value={draft.level}
              onChange={(e) =>
                setDraft({ ...draft, level: e.target.value as CourseDraft["level"] })
              }
            >
              <option>Beginner</option>
              <option>Intermediate</option>
              <option>Advanced</option>
            </select>
          </Field>
          <Field label="Enrollment access">
            <select
              value={draft.enrollment_access}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  enrollment_access: e.target.value as CourseDraft["enrollment_access"],
                })
              }
            >
              <option value="open">Open</option>
              <option value="approval">Approval</option>
              <option value="team">Team</option>
            </select>
          </Field>
          <Field label="Duration (minutes)">
            <input
              required
              type="number"
              min="1"
              value={draft.duration_minutes}
              onChange={(e) => setDraft({ ...draft, duration_minutes: Number(e.target.value) })}
            />
          </Field>
          <Field label="Price (cents)">
            <input
              required
              type="number"
              min="0"
              value={draft.price_cents}
              onChange={(e) => setDraft({ ...draft, price_cents: Number(e.target.value) })}
            />
          </Field>
          <Field label="Course cover">
            <select
              value={draft.art_key}
              onChange={(e) => setDraft({ ...draft, art_key: e.target.value })}
            >
              <option value="auto">Choose automatically from course topic</option>
              <option value="photo-technology">Technology</option>
              <option value="photo-design">Design</option>
              <option value="photo-business">Business</option>
              <option value="photo-learning">Learning</option>
            </select>
          </Field>
          <Field label="Skills (comma separated)">
            <input
              value={draft.skills}
              onChange={(e) => setDraft({ ...draft, skills: e.target.value })}
            />
          </Field>
          <div className="md:col-span-2">
            <Field label="Description">
              <textarea
                required
                rows={4}
                value={draft.description}
                onChange={(e) => setDraft({ ...draft, description: e.target.value })}
              />
            </Field>
          </div>
          <Checks
            published={draft.published}
            onPublished={(published) => setDraft({ ...draft, published })}
            certificate={draft.certificate_enabled}
            onCertificate={(certificate_enabled) => setDraft({ ...draft, certificate_enabled })}
          />
        </div>
        <Button className="mt-5 rounded-none">
          <Plus className="size-4" />
          {editing ? "Save course" : "Create course"}
        </Button>
      </form>
      <div className="overflow-x-auto border border-border bg-card">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="bg-secondary text-secondary-foreground">
            <tr>
              {["Course", "Category", "Lessons", "Enrolled", "Visibility", "Action"].map((x) => (
                <th key={x} className="px-4 py-3 font-medium">
                  {x}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {courses.map((course) => (
              <tr key={course.id} className="border-t border-border">
                <td className="px-4 py-4">
                  <p className="font-medium">{course.title}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{course.slug}</p>
                </td>
                <td className="px-4 py-4">{course.category}</td>
                <td className="px-4 py-4">
                  {lessons.filter((lesson) => lesson.course_id === course.id).length}
                </td>
                <td className="px-4 py-4">
                  {enrollments.filter((enrollment) => enrollment.course_id === course.id).length}
                </td>
                <td className="px-4 py-4">
                  <StatusPill value={course.published ? "Published" : "Draft"} />
                </td>
                <td className="px-4 py-4">
                  <Button size="sm" variant="outline" onClick={() => edit(course)}>
                    Edit
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-xs text-muted-foreground">
        Course visibility can be changed above. Existing courses are unpublished rather than deleted
        to preserve learner records.
      </p>
    </section>
  );
}

type PathCourseDraft = { course_id: string; required: boolean };
type PathDraft = {
  slug: string;
  title: string;
  eyebrow: string;
  description: string;
  outcome: string;
  level: "Beginner" | "Intermediate" | "Advanced";
  art_key: CourseCoverKey;
  published: boolean;
  courses: PathCourseDraft[];
};

function isCoverKey(value: string): value is CourseCoverKey {
  return ["auto", "photo-technology", "photo-design", "photo-business", "photo-learning"].includes(
    value,
  );
}

const emptyPath = (): PathDraft => ({
  slug: "",
  title: "",
  eyebrow: "",
  description: "",
  outcome: "",
  level: "Beginner",
  art_key: "auto",
  published: false,
  courses: [],
});

function LearningPathsPanel({ data, run }: { data: AdminData; run: Runner }) {
  const [draft, setDraft] = useState<PathDraft>(emptyPath);
  const [editing, setEditing] = useState<string | null>(null);

  function edit(path: AdminData["paths"][number]) {
    setEditing(path.id);
    setDraft({
      slug: path.slug,
      title: path.title,
      eyebrow: path.eyebrow,
      description: path.description,
      outcome: path.outcome,
      level: path.level,
      art_key: isCoverKey(path.art_key) ? path.art_key : "auto",
      published: path.published,
      courses: data.pathCourses
        .filter((course) => course.path_id === path.id)
        .sort((a, b) => a.position - b.position)
        .map((course) => ({ course_id: course.course_id, required: course.required })),
    });
  }

  function moveCourse(index: number, offset: -1 | 1) {
    const target = index + offset;
    if (target < 0 || target >= draft.courses.length) return;
    const courses = [...draft.courses];
    [courses[index], courses[target]] = [courses[target]!, courses[index]!];
    setDraft({ ...draft, courses });
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!isCoverKey(draft.art_key)) {
      toast.error("Choose a supported learning path cover.");
      return;
    }
    run(
      async () => {
        const result = await saveAdminLearningPath({
          data: {
            ...(editing ? { id: editing } : {}),
            ...draft,
            art_key: draft.art_key,
          },
        });
        setEditing(null);
        setDraft(emptyPath());
        return result;
      },
      editing ? "Learning path updated." : "Learning path created.",
    );
  }

  function addCourse() {
    const available = data.courses.find(
      (course) => !draft.courses.some((item) => item.course_id === course.id),
    );
    if (!available) {
      toast.info("Every course is already in this path.");
      return;
    }
    setDraft({
      ...draft,
      courses: [...draft.courses, { course_id: available.id, required: true }],
    });
  }

  return (
    <section>
      <PanelHeading
        eyebrow="Guided curriculum"
        title="Learning paths"
        detail={`${data.paths.length} paths`}
      />
      <form onSubmit={submit} className="mb-8 border border-border bg-card p-5 md:p-7">
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-display text-xl font-semibold">
            {editing ? "Edit learning path" : "Create a learning path"}
          </h2>
          {editing && (
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setEditing(null);
                setDraft(emptyPath());
              }}
            >
              Cancel edit
            </Button>
          )}
        </div>
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <Field label="Path title">
            <input
              required
              value={draft.title}
              onChange={(event) => setDraft({ ...draft, title: event.target.value })}
            />
          </Field>
          <Field label="Slug">
            <input
              required
              pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
              value={draft.slug}
              onChange={(event) => setDraft({ ...draft, slug: event.target.value })}
            />
          </Field>
          <Field label="Eyebrow">
            <input
              required
              value={draft.eyebrow}
              onChange={(event) => setDraft({ ...draft, eyebrow: event.target.value })}
            />
          </Field>
          <Field label="Level">
            <select
              value={draft.level}
              onChange={(event) =>
                setDraft({ ...draft, level: event.target.value as PathDraft["level"] })
              }
            >
              <option>Beginner</option>
              <option>Intermediate</option>
              <option>Advanced</option>
            </select>
          </Field>
          <Field label="Cover image">
            <select
              value={draft.art_key}
              onChange={(event) =>
                setDraft({
                  ...draft,
                  art_key: isCoverKey(event.target.value) ? event.target.value : "auto",
                })
              }
            >
              <option value="auto">Choose automatically from path topic</option>
              <option value="photo-technology">Technology</option>
              <option value="photo-design">Design</option>
              <option value="photo-business">Business</option>
              <option value="photo-learning">Learning</option>
            </select>
          </Field>
          <div className="md:col-span-2">
            <Field label="Description">
              <textarea
                required
                rows={3}
                value={draft.description}
                onChange={(event) => setDraft({ ...draft, description: event.target.value })}
              />
            </Field>
          </div>
          <div className="md:col-span-2">
            <Field label="Completion outcome">
              <textarea
                required
                rows={2}
                value={draft.outcome}
                onChange={(event) => setDraft({ ...draft, outcome: event.target.value })}
              />
            </Field>
          </div>
          <div className="md:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="font-medium">Course sequence</h3>
              <Button type="button" size="sm" variant="outline" onClick={addCourse}>
                <Plus className="size-4" />
                Add course
              </Button>
            </div>
            {draft.courses.length ? (
              <ol className="mt-3 space-y-2">
                {draft.courses.map((item, index) => (
                  <li
                    key={`${item.course_id}-${index}`}
                    className="flex flex-wrap items-center gap-2 border border-border p-3"
                  >
                    <span className="w-7 text-xs text-muted-foreground">{index + 1}.</span>
                    <select
                      aria-label={`Course for step ${index + 1}`}
                      required
                      value={item.course_id}
                      className="admin-control min-w-48 flex-1"
                      onChange={(event) => {
                        const courses = [...draft.courses];
                        courses[index] = { ...item, course_id: event.target.value };
                        setDraft({ ...draft, courses });
                      }}
                    >
                      {data.courses
                        .filter(
                          (course) =>
                            course.id === item.course_id ||
                            !draft.courses.some((selected) => selected.course_id === course.id),
                        )
                        .map((course) => (
                          <option key={course.id} value={course.id}>
                            {course.title}
                            {course.published ? "" : " (draft)"}
                          </option>
                        ))}
                    </select>
                    <label className="flex items-center gap-2 px-2 text-sm">
                      <input
                        type="checkbox"
                        checked={item.required}
                        onChange={(event) => {
                          const courses = [...draft.courses];
                          courses[index] = { ...item, required: event.target.checked };
                          setDraft({ ...draft, courses });
                        }}
                      />
                      Required
                    </label>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      aria-label={`Move step ${index + 1} up`}
                      disabled={index === 0}
                      onClick={() => moveCourse(index, -1)}
                    >
                      <ArrowUp className="size-4" />
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      aria-label={`Move step ${index + 1} down`}
                      disabled={index === draft.courses.length - 1}
                      onClick={() => moveCourse(index, 1)}
                    >
                      <ArrowDown className="size-4" />
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      aria-label={`Remove step ${index + 1}`}
                      onClick={() =>
                        setDraft({
                          ...draft,
                          courses: draft.courses.filter((_, courseIndex) => courseIndex !== index),
                        })
                      }
                    >
                      <X className="size-4" />
                    </Button>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="mt-3 border border-dashed border-input p-4 text-sm text-muted-foreground">
                Add courses in the order learners should follow.
              </p>
            )}
          </div>
          <Checks
            published={draft.published}
            onPublished={(published) => setDraft({ ...draft, published })}
          />
        </div>
        <Button className="mt-5 rounded-none">
          <Plus className="size-4" />
          {editing ? "Save learning path" : "Create learning path"}
        </Button>
      </form>
      {data.paths.length ? (
        <div className="overflow-x-auto border border-border bg-card">
          <table className="w-full min-w-[620px] text-left text-sm">
            <thead className="bg-secondary text-secondary-foreground">
              <tr>
                {["Path", "Courses", "Visibility", "Action"].map((heading) => (
                  <th key={heading} className="px-4 py-3 font-medium">
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.paths.map((path) => (
                <tr key={path.id} className="border-t border-border">
                  <td className="px-4 py-4 font-medium">{path.title}</td>
                  <td className="px-4 py-4">
                    {data.pathCourses.filter((course) => course.path_id === path.id).length}
                  </td>
                  <td className="px-4 py-4">
                    <StatusPill value={path.published ? "Published" : "Draft"} />
                  </td>
                  <td className="px-4 py-4">
                    <Button size="sm" variant="outline" onClick={() => edit(path)}>
                      Edit
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState>No learning paths created yet.</EmptyState>
      )}
    </section>
  );
}

function LessonsPanel({
  courses,
  lessons,
  run,
}: {
  courses: AdminData["courses"];
  lessons: AdminData["lessons"];
  run: Runner;
}) {
  type LessonDraft = {
    course_id: string;
    title: string;
    summary: string;
    kind: "text" | "video" | "resource" | "exercise" | "quiz";
    position: number;
    duration_minutes: number;
    content: LessonContent;
    is_preview: boolean;
    published: boolean;
  };
  const lessonKinds: Lesson["kind"][] = ["text", "video", "resource", "exercise", "quiz"];
  function emptyContent(kind: Lesson["kind"]): LessonContent {
    switch (kind) {
      case "text":
        return { body: "" };
      case "video":
        return { videoUrl: "", body: "" };
      case "resource":
        return { resourceName: "", body: "" };
      case "exercise":
        return { prompt: "", placeholder: "", graded: false };
      case "quiz":
        return { questions: [{ question: "", options: ["", ""], answer: 0 }] };
    }
  }
  function editableContent(lesson: Lesson): LessonContent {
    const content: LessonContent = { ...emptyContent(lesson.kind), ...lesson.content };
    if (lesson.kind === "resource") {
      content.resourceName = lesson.content.resourceName ?? lesson.title;
      if (!content.resourceUrl) delete content.resourceUrl;
    }
    if (lesson.kind === "quiz") {
      content.questions =
        lesson.content.questions?.map((question) => ({
          ...question,
          options: [...question.options],
        })) ??
        emptyContent("quiz").questions ??
        [];
    }
    return content;
  }
  const [courseId, setCourseId] = useState(courses[0]?.id ?? "");
  const [editing, setEditing] = useState<string | null>(null);
  const blank = (selectedCourseId: string): LessonDraft => ({
    course_id: selectedCourseId,
    title: "",
    summary: "",
    kind: "text",
    position: 1,
    duration_minutes: 10,
    content: emptyContent("text"),
    is_preview: false,
    published: true,
  });
  const [draft, setDraft] = useState(blank(courseId));
  const filtered = lessons.filter((lesson) => lesson.course_id === courseId);
  function selectCourse(nextId: string) {
    setCourseId(nextId);
    setEditing(null);
    setDraft(blank(nextId));
  }
  function updateQuestion(
    index: number,
    patch: Partial<NonNullable<LessonContent["questions"]>[number]>,
  ) {
    const questions = [...(draft.content.questions ?? [])];
    questions[index] = { ...questions[index]!, ...patch };
    setDraft({ ...draft, content: { ...draft.content, questions } });
  }
  function submit(event: FormEvent) {
    event.preventDefault();
    run(
      () => saveAdminLesson({ data: { ...(editing ? { id: editing } : {}), ...draft } }),
      editing ? "Lesson updated." : "Lesson created.",
    );
    setEditing(null);
    setDraft(blank(courseId));
  }
  return (
    <section>
      <PanelHeading
        eyebrow="Learning content"
        title="Lessons"
        detail={`${lessons.length} lessons`}
      />
      <div className="mb-5 max-w-sm">
        <Field label="Select course">
          <select value={courseId} onChange={(e) => selectCourse(e.target.value)}>
            {courses.map((course) => (
              <option key={course.id} value={course.id}>
                {course.title}
              </option>
            ))}
          </select>
        </Field>
      </div>
      {!courses.length ? (
        <EmptyState>
          No courses are available yet. Create a course before adding lessons.
        </EmptyState>
      ) : (
        <>
          <form onSubmit={submit} className="mb-8 border border-border bg-card p-5 md:p-7">
            <div className="flex items-center justify-between gap-4">
              <h2 className="font-display text-xl font-semibold">
                {editing ? "Edit lesson" : "Create a lesson"}
              </h2>
              {editing && (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    setEditing(null);
                    setDraft(blank(courseId));
                  }}
                >
                  Cancel edit
                </Button>
              )}
            </div>
            <div className="mt-5 grid gap-4 md:grid-cols-2">
              <Field label="Lesson title">
                <input
                  required
                  value={draft.title}
                  onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                />
              </Field>
              <Field label="Content type">
                <select
                  value={draft.kind}
                  onChange={(event) => {
                    const kind = lessonKinds.find((candidate) => candidate === event.target.value);
                    if (kind) setDraft({ ...draft, kind, content: emptyContent(kind) });
                  }}
                >
                  {lessonKinds.map((kind) => (
                    <option key={kind}>{kind}</option>
                  ))}
                </select>
              </Field>
              <Field label="Position">
                <input
                  required
                  type="number"
                  min="1"
                  value={draft.position}
                  onChange={(e) => setDraft({ ...draft, position: Number(e.target.value) })}
                />
              </Field>
              <Field label="Duration (minutes)">
                <input
                  required
                  type="number"
                  min="1"
                  value={draft.duration_minutes}
                  onChange={(e) => setDraft({ ...draft, duration_minutes: Number(e.target.value) })}
                />
              </Field>
              <div className="md:col-span-2">
                <Field label="Summary">
                  <textarea
                    required
                    rows={2}
                    value={draft.summary}
                    onChange={(e) => setDraft({ ...draft, summary: e.target.value })}
                  />
                </Field>
              </div>
              {draft.kind === "text" && (
                <div className="md:col-span-2">
                  <Field label="Lesson text">
                    <textarea
                      required
                      rows={10}
                      value={draft.content.body ?? ""}
                      onChange={(event) =>
                        setDraft({
                          ...draft,
                          content: { ...draft.content, body: event.target.value },
                        })
                      }
                    />
                  </Field>
                </div>
              )}
              {draft.kind === "video" && (
                <>
                  <Field label="Video URL">
                    <input
                      required
                      type="url"
                      placeholder="https://example.com/video.mp4"
                      value={draft.content.videoUrl ?? ""}
                      onChange={(event) =>
                        setDraft({
                          ...draft,
                          content: { ...draft.content, videoUrl: event.target.value },
                        })
                      }
                    />
                  </Field>
                  <div className="md:col-span-2">
                    <Field label="Transcript or notes (optional)">
                      <textarea
                        rows={5}
                        value={draft.content.body ?? ""}
                        onChange={(event) =>
                          setDraft({
                            ...draft,
                            content: { ...draft.content, body: event.target.value },
                          })
                        }
                      />
                    </Field>
                  </div>
                </>
              )}
              {draft.kind === "resource" && (
                <>
                  <Field label="Resource title">
                    <input
                      required
                      value={draft.content.resourceName ?? ""}
                      onChange={(event) =>
                        setDraft({
                          ...draft,
                          content: { ...draft.content, resourceName: event.target.value },
                        })
                      }
                    />
                  </Field>
                  <Field label="Resource URL (optional if providing text)">
                    <input
                      type="url"
                      placeholder="https://example.com/resource.pdf"
                      value={draft.content.resourceUrl ?? ""}
                      onChange={(event) => {
                        const content = { ...draft.content };
                        if (event.target.value) content.resourceUrl = event.target.value;
                        else delete content.resourceUrl;
                        setDraft({ ...draft, content });
                      }}
                    />
                  </Field>
                  <div className="md:col-span-2">
                    <Field label="Text resource contents (optional)">
                      <textarea
                        rows={6}
                        value={draft.content.body ?? ""}
                        onChange={(event) =>
                          setDraft({
                            ...draft,
                            content: { ...draft.content, body: event.target.value },
                          })
                        }
                      />
                    </Field>
                    <p className="mt-2 text-xs text-muted-foreground">
                      Add a web link, text to download, or both.
                    </p>
                  </div>
                </>
              )}
              {draft.kind === "exercise" && (
                <>
                  <div className="md:col-span-2">
                    <Field label="Exercise instructions">
                      <textarea
                        required
                        rows={6}
                        value={draft.content.prompt ?? ""}
                        onChange={(event) =>
                          setDraft({
                            ...draft,
                            content: { ...draft.content, prompt: event.target.value },
                          })
                        }
                      />
                    </Field>
                  </div>
                  <Field label="Response placeholder (optional)">
                    <input
                      value={draft.content.placeholder ?? ""}
                      onChange={(event) =>
                        setDraft({
                          ...draft,
                          content: { ...draft.content, placeholder: event.target.value },
                        })
                      }
                    />
                  </Field>
                  <label className="flex items-center gap-2 self-end pb-3 text-sm">
                    <input
                      type="checkbox"
                      checked={draft.content.graded ?? false}
                      onChange={(event) =>
                        setDraft({
                          ...draft,
                          content: { ...draft.content, graded: event.target.checked },
                        })
                      }
                    />
                    Instructor review
                  </label>
                </>
              )}
              {draft.kind === "quiz" && (
                <div className="space-y-4 md:col-span-2">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h3 className="font-medium">Quiz questions</h3>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={(draft.content.questions?.length ?? 0) >= 50}
                      onClick={() =>
                        setDraft({
                          ...draft,
                          content: {
                            ...draft.content,
                            questions: [
                              ...(draft.content.questions ?? []),
                              { question: "", options: ["", ""], answer: 0 },
                            ],
                          },
                        })
                      }
                    >
                      <Plus className="size-4" />
                      Add question
                    </Button>
                  </div>
                  {(draft.content.questions ?? []).map((question, questionIndex) => (
                    <fieldset
                      key={questionIndex}
                      className="space-y-3 border border-border p-4 md:p-5"
                    >
                      <div className="flex items-start gap-3">
                        <label className="flex-1 text-sm">
                          Question {questionIndex + 1}
                          <input
                            required
                            className="admin-control mt-2"
                            value={question.question}
                            onChange={(event) =>
                              updateQuestion(questionIndex, { question: event.target.value })
                            }
                          />
                        </label>
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          aria-label={`Remove question ${questionIndex + 1}`}
                          disabled={(draft.content.questions?.length ?? 0) <= 1}
                          onClick={() =>
                            setDraft({
                              ...draft,
                              content: {
                                ...draft.content,
                                questions: (draft.content.questions ?? []).filter(
                                  (_, index) => index !== questionIndex,
                                ),
                              },
                            })
                          }
                        >
                          <X className="size-4" />
                        </Button>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Mark the correct answer, then enter each answer choice.
                      </p>
                      <div className="space-y-2">
                        {question.options.map((option, optionIndex) => (
                          <div key={optionIndex} className="flex items-center gap-3">
                            <label className="flex shrink-0 items-center gap-2 text-xs">
                              <input
                                type="radio"
                                name={`correct-answer-${questionIndex}`}
                                checked={question.answer === optionIndex}
                                onChange={() =>
                                  updateQuestion(questionIndex, { answer: optionIndex })
                                }
                              />
                              Correct
                            </label>
                            <input
                              required
                              aria-label={`Answer ${optionIndex + 1} for question ${questionIndex + 1}`}
                              className="admin-control"
                              value={option}
                              onChange={(event) => {
                                const options = [...question.options];
                                options[optionIndex] = event.target.value;
                                updateQuestion(questionIndex, { options });
                              }}
                            />
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              aria-label={`Remove answer ${optionIndex + 1} from question ${questionIndex + 1}`}
                              disabled={question.options.length <= 2}
                              onClick={() => {
                                const options = question.options.filter(
                                  (_, index) => index !== optionIndex,
                                );
                                const answer =
                                  question.answer === optionIndex
                                    ? 0
                                    : question.answer > optionIndex
                                      ? question.answer - 1
                                      : question.answer;
                                updateQuestion(questionIndex, { options, answer });
                              }}
                            >
                              <X className="size-4" />
                            </Button>
                          </div>
                        ))}
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={question.options.length >= 6}
                        onClick={() =>
                          updateQuestion(questionIndex, {
                            options: [...question.options, ""],
                          })
                        }
                      >
                        <Plus className="size-4" />
                        Add answer
                      </Button>
                    </fieldset>
                  ))}
                </div>
              )}
              <Checks
                published={draft.published}
                onPublished={(published) => setDraft({ ...draft, published })}
                preview={draft.is_preview}
                onPreview={(is_preview) => setDraft({ ...draft, is_preview })}
              />
            </div>
            <Button className="mt-5 rounded-none">
              <Plus className="size-4" />
              {editing ? "Save lesson" : "Create lesson"}
            </Button>
          </form>
          {filtered.length ? (
            <div className="divide-y divide-border border border-border bg-card">
              {filtered.map((lesson) => (
                <div
                  key={lesson.id}
                  className="flex flex-wrap items-center justify-between gap-4 p-4"
                >
                  <div>
                    <p className="font-medium">
                      {lesson.position}. {lesson.title}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {lesson.kind} · {lesson.duration_minutes} min
                      {lesson.is_preview ? " · Preview" : ""} ·{" "}
                      {lesson.published ? "Published" : "Draft"}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setEditing(lesson.id);
                      setDraft({
                        course_id: lesson.course_id,
                        title: lesson.title,
                        summary: lesson.summary,
                        kind: lesson.kind,
                        position: lesson.position,
                        duration_minutes: lesson.duration_minutes,
                        content: editableContent(lesson),
                        is_preview: lesson.is_preview,
                        published: lesson.published,
                      });
                    }}
                  >
                    Edit
                  </Button>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState>No lessons in this course yet.</EmptyState>
          )}
        </>
      )}
    </section>
  );
}

function LearnersPanel({ data, run }: { data: AdminData; run: Runner }) {
  const [search, setSearch] = useState("");
  const learners = data.profiles.filter((profile) =>
    `${profile.display_name} ${profile.headline}`.toLowerCase().includes(search.toLowerCase()),
  );
  return (
    <section>
      <PanelHeading eyebrow="People" title="Learners" detail={`${data.profiles.length} profiles`} />
      <div className="mb-5 max-w-md">
        <Field label="Search learners">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Name or headline"
          />
        </Field>
      </div>
      {learners.length ? (
        <div className="overflow-x-auto border border-border bg-card">
          <table className="w-full min-w-[650px] text-left text-sm">
            <thead className="bg-secondary text-secondary-foreground">
              <tr>
                {["Learner", "Joined", "Enrollments", "Roles", "Instructor access"].map((x) => (
                  <th key={x} className="px-4 py-3 font-medium">
                    {x}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {learners.map((learner) => {
                const roles = data.roles.filter((role) => role.user_id === learner.id);
                const instructor = roles.some((role) => role.role === "instructor");
                return (
                  <tr key={learner.id} className="border-t border-border">
                    <td className="px-4 py-4">
                      <p className="font-medium">{learner.display_name}</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {learner.headline || "Learner"}
                      </p>
                    </td>
                    <td className="px-4 py-4 text-muted-foreground">
                      {formatDate(learner.created_at)}
                    </td>
                    <td className="px-4 py-4">
                      {data.enrollments.filter((item) => item.user_id === learner.id).length}
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex flex-wrap gap-1">
                        {roles.map((role) => (
                          <StatusPill key={role.role} value={role.role} />
                        ))}
                        {!roles.length && (
                          <span className="text-xs text-muted-foreground">Learner account</span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          run(
                            () =>
                              setUserRole({
                                data: {
                                  userId: learner.id,
                                  role: "instructor",
                                  action: instructor ? "remove" : "add",
                                },
                              }),
                            instructor ? "Instructor access removed." : "Instructor access added.",
                          )
                        }
                      >
                        {instructor ? "Remove instructor" : "Add instructor"}
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState>No learner profiles match this search.</EmptyState>
      )}
    </section>
  );
}

function EnrollmentsPanel({ data, run }: { data: AdminData; run: Runner }) {
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState({
    user_id: data.profiles[0]?.id ?? "",
    course_id: data.courses[0]?.id ?? "",
    status: "active" as "active" | "completed" | "suspended",
    completion_percent: 0,
  });
  function edit(enrollment: AdminData["enrollments"][number]) {
    setEditing(enrollment.id);
    setDraft({
      user_id: enrollment.user_id,
      course_id: enrollment.course_id,
      status:
        enrollment.status === "completed" || enrollment.status === "suspended"
          ? enrollment.status
          : "active",
      completion_percent: enrollment.completion_percent,
    });
  }
  function submit(event: FormEvent) {
    event.preventDefault();
    run(
      () => saveAdminEnrollment({ data: { ...(editing ? { id: editing } : {}), ...draft } }),
      editing ? "Enrollment updated." : "Learner enrolled.",
    );
    setEditing(null);
  }
  return (
    <section>
      <PanelHeading
        eyebrow="Access and progress"
        title="Enrollments"
        detail={`${data.enrollments.length} records`}
      />
      {data.profiles.length && data.courses.length ? (
        <form onSubmit={submit} className="mb-8 border border-border bg-card p-5 md:p-7">
          <div className="flex items-center justify-between gap-4">
            <h2 className="font-display text-xl font-semibold">
              {editing ? "Edit enrollment" : "Enroll a learner"}
            </h2>
            {editing && (
              <Button type="button" variant="ghost" onClick={() => setEditing(null)}>
                Cancel edit
              </Button>
            )}
          </div>
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            <Field label="Learner">
              <select
                value={draft.user_id}
                onChange={(e) => setDraft({ ...draft, user_id: e.target.value })}
              >
                {data.profiles.map((profile) => (
                  <option key={profile.id} value={profile.id}>
                    {profile.display_name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Course">
              <select
                value={draft.course_id}
                onChange={(e) => setDraft({ ...draft, course_id: e.target.value })}
              >
                {data.courses.map((course) => (
                  <option key={course.id} value={course.id}>
                    {course.title}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Status">
              <select
                value={draft.status}
                onChange={(e) =>
                  setDraft({ ...draft, status: e.target.value as typeof draft.status })
                }
              >
                <option value="active">Active</option>
                <option value="completed">Completed</option>
                <option value="suspended">Suspended</option>
              </select>
            </Field>
            <Field label="Completion (%)">
              <input
                type="number"
                min="0"
                max="100"
                value={draft.completion_percent}
                onChange={(e) => setDraft({ ...draft, completion_percent: Number(e.target.value) })}
              />
            </Field>
          </div>
          <Button className="mt-5 rounded-none">
            <Plus className="size-4" />
            {editing ? "Save enrollment" : "Enroll learner"}
          </Button>
        </form>
      ) : (
        <EmptyState>Add a learner and course before creating enrollments.</EmptyState>
      )}
      {data.enrollments.length ? (
        <div className="overflow-x-auto border border-border bg-card">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead className="bg-secondary text-secondary-foreground">
              <tr>
                {["Learner", "Course", "Status", "Completion", "Enrolled", "Action"].map((x) => (
                  <th key={x} className="px-4 py-3 font-medium">
                    {x}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.enrollments.map((enrollment) => (
                <tr key={enrollment.id} className="border-t border-border">
                  <td className="px-4 py-4">
                    {data.profiles.find((p) => p.id === enrollment.user_id)?.display_name ??
                      "Unknown learner"}
                  </td>
                  <td className="px-4 py-4">
                    {data.courses.find((c) => c.id === enrollment.course_id)?.title ??
                      "Unknown course"}
                  </td>
                  <td className="px-4 py-4">
                    <StatusPill value={enrollment.status} />
                  </td>
                  <td className="px-4 py-4">{enrollment.completion_percent}%</td>
                  <td className="px-4 py-4 text-muted-foreground">
                    {formatDate(enrollment.enrolled_at)}
                  </td>
                  <td className="px-4 py-4">
                    <Button size="sm" variant="outline" onClick={() => edit(enrollment)}>
                      Edit
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState>No enrollments yet.</EmptyState>
      )}
    </section>
  );
}

type SessionDraft = {
  course_id: string;
  title: string;
  description: string;
  host_name: string;
  session_type: string;
  starts_at: string;
  duration_minutes: number;
  capacity: number;
  meeting_provider: string;
  meeting_url: string;
  published: boolean;
};
function localDateTime(value?: string) {
  const date = value ? new Date(value) : new Date(Date.now() + 86400000);
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 16);
}

function SessionsPanel({ data, run }: { data: AdminData; run: Runner }) {
  const { user } = useAuth();
  const [connectingGoogle, setConnectingGoogle] = useState(false);
  const blank = (): SessionDraft => ({
    course_id: "",
    title: "",
    description: "",
    host_name: "",
    session_type: "Workshop",
    starts_at: localDateTime(),
    duration_minutes: 60,
    capacity: 30,
    meeting_provider: "Google Meet",
    meeting_url: "",
    published: true,
  });
  const [draft, setDraft] = useState<SessionDraft>(blank);
  const [editing, setEditing] = useState<string | null>(null);
  const {
    data: googleCalendar,
    isLoading: isLoadingGoogleCalendar,
    error: googleCalendarError,
  } = useQuery({
    queryKey: ["google-calendar-connection", user?.id],
    queryFn: () => getGoogleCalendarConnection(),
    enabled: Boolean(user),
    retry: false,
  });

  async function connectGoogleCalendar() {
    setConnectingGoogle(true);
    try {
      const result = await authClient.linkSocial({
        provider: "google",
        callbackURL: `${window.location.origin}/admin`,
        errorCallbackURL: `${window.location.origin}/admin`,
        scopes: [GOOGLE_CALENDAR_EVENTS_SCOPE],
        additionalParams: { access_type: "offline", prompt: "consent" },
        disableRedirect: true,
      });
      if (result.error) throw new Error(result.error.message || "Google account linking failed.");
      const authorizationUrl = result.data?.url;
      if (!authorizationUrl) throw new Error("Google did not return an authorization URL.");
      window.location.assign(authorizationUrl);
    } catch (error) {
      setConnectingGoogle(false);
      toast.error(
        error instanceof Error ? error.message : "Google Calendar could not be connected.",
      );
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const starts_at = new Date(draft.starts_at);
    if (Number.isNaN(starts_at.getTime())) {
      toast.error("Choose a valid session date and time.");
      return;
    }
    const currentSession = data.sessions.find((session) => session.id === editing);
    if (
      currentSession?.published &&
      !draft.published &&
      data.registrations.some((registration) => registration.session_id === currentSession.id)
    ) {
      toast.error("Use Cancel & notify on the session card to notify registered learners.");
      return;
    }
    run(
      async () => {
        const result = await saveAdminSession({
          data: {
            ...(editing ? { id: editing } : {}),
            ...draft,
            course_id: draft.course_id || null,
            starts_at: starts_at.toISOString(),
            meeting_url: draft.meeting_url || null,
          },
        });
        setEditing(null);
        setDraft(blank());
        return result;
      },
      editing ? "Live session updated." : "Live session created.",
    );
  }
  return (
    <section>
      <PanelHeading
        eyebrow="Events"
        title="Live sessions"
        detail={`${data.sessions.length} sessions`}
      />
      <form onSubmit={submit} className="mb-8 border border-border bg-card p-5 md:p-7">
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-display text-xl font-semibold">
            {editing ? "Edit live session" : "Schedule a live session"}
          </h2>
          {editing && (
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setEditing(null);
                setDraft(blank());
              }}
            >
              Cancel edit
            </Button>
          )}
        </div>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border border-border p-4">
          <div className="text-sm">
            <p className="font-medium">Google Calendar</p>
            <p className="mt-1 text-muted-foreground">
              {googleCalendarError
                ? "Could not check the Google Calendar connection."
                : !googleCalendar?.configured
                  ? "Configure Google OAuth on the server to connect a calendar."
                  : googleCalendar.connected
                    ? "Connected. New Google Meet sessions will be added to your calendar."
                    : googleCalendar.linked
                      ? "Reconnect and grant Calendar events permission."
                      : "Connect your Google account to create Meet links automatically."}
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            className="rounded-none bg-transparent"
            disabled={isLoadingGoogleCalendar || !googleCalendar?.configured || connectingGoogle}
            onClick={connectGoogleCalendar}
          >
            {connectingGoogle
              ? "Connecting…"
              : googleCalendar?.linked
                ? "Reconnect Google Calendar"
                : "Connect Google Calendar"}
          </Button>
        </div>
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <Field label="Session title">
            <input
              required
              value={draft.title}
              onChange={(e) => setDraft({ ...draft, title: e.target.value })}
            />
          </Field>
          <Field label="Related course (optional)">
            <select
              value={draft.course_id}
              onChange={(e) => setDraft({ ...draft, course_id: e.target.value })}
            >
              <option value="">No course</option>
              {data.courses.map((course) => (
                <option key={course.id} value={course.id}>
                  {course.title}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Host">
            <input
              required
              value={draft.host_name}
              onChange={(e) => setDraft({ ...draft, host_name: e.target.value })}
            />
          </Field>
          <Field label="Session type">
            <input
              required
              value={draft.session_type}
              onChange={(e) => setDraft({ ...draft, session_type: e.target.value })}
            />
          </Field>
          <Field label="Starts at">
            <input
              required
              type="datetime-local"
              value={draft.starts_at}
              onChange={(e) => setDraft({ ...draft, starts_at: e.target.value })}
            />
          </Field>
          <Field label="Duration (minutes)">
            <input
              required
              type="number"
              min="1"
              value={draft.duration_minutes}
              onChange={(e) => setDraft({ ...draft, duration_minutes: Number(e.target.value) })}
            />
          </Field>
          <Field label="Capacity">
            <input
              required
              type="number"
              min="1"
              value={draft.capacity}
              onChange={(e) => setDraft({ ...draft, capacity: Number(e.target.value) })}
            />
          </Field>
          <Field label="Meeting provider">
            <input
              required
              value={draft.meeting_provider}
              onChange={(e) => setDraft({ ...draft, meeting_provider: e.target.value })}
            />
          </Field>
          <Field label="Meeting URL">
            <input
              type="url"
              value={draft.meeting_url}
              placeholder={
                draft.meeting_provider === "Google Meet" ? "Generated when you save" : undefined
              }
              onChange={(e) => setDraft({ ...draft, meeting_url: e.target.value })}
            />
          </Field>
          <div className="md:col-span-2">
            <Field label="Description">
              <textarea
                required
                rows={3}
                value={draft.description}
                onChange={(e) => setDraft({ ...draft, description: e.target.value })}
              />
            </Field>
          </div>
          <Checks
            published={draft.published}
            onPublished={(published) => setDraft({ ...draft, published })}
          />
        </div>
        <Button className="mt-5 rounded-none">
          <Plus className="size-4" />
          {editing ? "Save session" : "Schedule session"}
        </Button>
      </form>
      <div className="space-y-4">
        {data.sessions.map((session) => {
          const registrations = data.registrations.filter((item) => item.session_id === session.id);
          return (
            <article key={session.id} className="border border-border bg-card">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border p-5">
                <div>
                  <p className="font-display text-xl font-semibold">{session.title}</p>
                  <p className="mt-2 text-sm text-muted-foreground">
                    {formatDate(session.starts_at)} · {session.host_name} · {registrations.length}/
                    {session.capacity} registered ·{" "}
                    {session.published ? "Published" : "Unpublished"}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={!registrations.length}
                    onClick={() =>
                      run(
                        () => sendAdminSessionReminder({ data: { id: session.id } }),
                        "Reminder sent to registered learners.",
                      )
                    }
                  >
                    Send reminder
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={!session.published && !registrations.length}
                    onClick={() => {
                      const action = session.published
                        ? "cancel"
                        : "send another cancellation notice for";
                      if (
                        window.confirm(
                          registrations.length
                            ? `Are you sure you want to ${action} "${session.title}" and email its ${registrations.length} registered learner(s)?`
                            : `Are you sure you want to cancel "${session.title}"? No learners are registered.`,
                        )
                      ) {
                        run(
                          () => cancelAndNotifyAdminSession({ data: { id: session.id } }),
                          registrations.length
                            ? "Cancellation notices sent."
                            : "Session cancelled; no learners were registered.",
                        );
                      }
                    }}
                  >
                    {session.published
                      ? registrations.length
                        ? "Cancel & notify"
                        : "Cancel session"
                      : "Resend cancellation notice"}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setEditing(session.id);
                      setDraft({
                        course_id: session.course_id ?? "",
                        title: session.title,
                        description: session.description,
                        host_name: session.host_name,
                        session_type: session.session_type,
                        starts_at: localDateTime(session.starts_at),
                        duration_minutes: session.duration_minutes,
                        capacity: session.capacity,
                        meeting_provider: session.meeting_provider,
                        meeting_url: session.meeting_url ?? "",
                        published: session.published,
                      });
                    }}
                  >
                    Edit
                  </Button>
                </div>
              </div>
              {registrations.length > 0 && (
                <div className="divide-y divide-border">
                  {registrations.map((registration) => (
                    <div
                      key={registration.id}
                      className="flex flex-wrap items-center justify-between gap-3 px-5 py-3"
                    >
                      <span className="text-sm">
                        {data.profiles.find((p) => p.id === registration.user_id)?.display_name ??
                          "Unknown learner"}
                      </span>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                          run(
                            () =>
                              setAdminRegistrationAttendance({
                                data: { id: registration.id, attended: !registration.attended_at },
                              }),
                            registration.attended_at
                              ? "Attendance cleared."
                              : "Learner marked as attended.",
                          )
                        }
                      >
                        {registration.attended_at ? (
                          <>
                            <Check className="size-4" /> Attended
                          </>
                        ) : (
                          "Mark attended"
                        )}
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </article>
          );
        })}
        {!data.sessions.length && <EmptyState>No live sessions scheduled.</EmptyState>}
      </div>
    </section>
  );
}

function ReportsPanel({ data }: { data: AdminData }) {
  const [period, setPeriod] = useState("all");
  const cutoff = period === "all" ? null : Date.now() - Number(period) * 24 * 60 * 60 * 1000;
  const enrollmentRows = data.enrollments.filter(
    (item) => cutoff === null || new Date(item.enrolled_at).getTime() >= cutoff,
  );
  const registrationRows = data.registrations.filter(
    (item) => cutoff === null || new Date(item.registered_at).getTime() >= cutoff,
  );
  const courseReports = data.courses.map((course) => {
    const enrollments = enrollmentRows.filter((item) => item.course_id === course.id);
    const completed = enrollments.filter((item) => item.status === "completed").length;
    return {
      course,
      total: enrollments.length,
      completed,
      average: enrollments.length
        ? Math.round(
            enrollments.reduce((sum, item) => sum + item.completion_percent, 0) /
              enrollments.length,
          )
        : 0,
    };
  });
  const attended = registrationRows.filter((registration) =>
    Boolean(registration.attended_at),
  ).length;
  const atRisk = enrollmentRows.filter(
    (item) => item.status === "active" && item.completion_percent < 50,
  ).length;
  function downloadCsv() {
    const rows = [
      ["Learner", "Course", "Status", "Completion percent", "Enrolled at"],
      ...enrollmentRows.map((item) => [
        data.profiles.find((profile) => profile.id === item.user_id)?.display_name ??
          "Unknown learner",
        data.courses.find((course) => course.id === item.course_id)?.title ?? "Unknown course",
        item.status,
        String(item.completion_percent),
        item.enrolled_at,
      ]),
    ];
    const csv = rows.map((row) => row.map(csvCell).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "elevate-academy-enrollments.csv";
    anchor.click();
    URL.revokeObjectURL(url);
  }

  function downloadAttendanceCsv() {
    const rows = [
      ["Learner", "Session", "Registered at", "Attended", "Attended at"],
      ...registrationRows.map((item) => [
        data.profiles.find((profile) => profile.id === item.user_id)?.display_name ??
          "Unknown learner",
        data.sessions.find((session) => session.id === item.session_id)?.title ?? "Unknown session",
        item.registered_at,
        item.attended_at ? "Yes" : "No",
        item.attended_at ?? "",
      ]),
    ];
    const csv = rows.map((row) => row.map(csvCell).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "elevate-academy-attendance.csv";
    anchor.click();
    URL.revokeObjectURL(url);
  }

  return (
    <section>
      <PanelHeading
        eyebrow="Learning outcomes"
        title="Reports"
        detail="Enrollment, progress and session attendance"
      />
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          Showing {enrollmentRows.length} enrollments and {registrationRows.length} registrations
        </p>
        <label className="flex items-center gap-3 text-sm">
          Reporting period
          <select
            className="admin-control w-auto min-w-40"
            value={period}
            onChange={(event) => setPeriod(event.target.value)}
          >
            <option value="all">All time</option>
            <option value="30">Last 30 days</option>
            <option value="90">Last 90 days</option>
            <option value="365">Last 12 months</option>
          </select>
        </label>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          [enrollmentRows.length, "Total enrollments"],
          [
            enrollmentRows.filter((item) => item.status === "completed").length,
            "Completed courses",
          ],
          [atRisk, "Active under 50% progress"],
          [
            `${registrationRows.length ? Math.round((attended / registrationRows.length) * 100) : 0}%`,
            "Session attendance",
          ],
        ].map(([value, label]) => (
          <div key={label} className="border border-border bg-card p-5">
            <p className="font-display text-4xl font-semibold">{value}</p>
            <p className="mt-2 text-sm text-muted-foreground">{label}</p>
          </div>
        ))}
      </div>
      <div className="mt-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-semibold">Course performance</h2>
          <p className="mt-1 text-sm text-muted-foreground">Enrollment and completion by course.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" className="rounded-none bg-transparent" onClick={downloadCsv}>
            <ArrowDownToLine />
            Export enrollments CSV
          </Button>
          <Button
            variant="outline"
            className="rounded-none bg-transparent"
            onClick={downloadAttendanceCsv}
          >
            <ArrowDownToLine />
            Export attendance CSV
          </Button>
        </div>
      </div>
      <div className="mt-4 overflow-x-auto border border-border bg-card">
        <table className="w-full min-w-[600px] text-left text-sm">
          <thead className="bg-secondary text-secondary-foreground">
            <tr>
              {["Course", "Enrolled", "Completed", "Avg. progress", "Published"].map((x) => (
                <th key={x} className="px-4 py-3 font-medium">
                  {x}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {courseReports.map(({ course, total, completed, average }) => (
              <tr key={course.id} className="border-t border-border">
                <td className="px-4 py-4 font-medium">{course.title}</td>
                <td className="px-4 py-4">{total}</td>
                <td className="px-4 py-4">{completed}</td>
                <td className="px-4 py-4">{average}%</td>
                <td className="px-4 py-4">{course.published ? "Yes" : "No"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function InvoicesPanel({ data, run }: { data: AdminData; run: Runner }) {
  const statuses = ["new", "in_review", "approved", "declined", "fulfilled"] as const;
  const [billingMonths, setBillingMonths] = useState<Record<string, number>>({});
  const [dueDays, setDueDays] = useState<Record<string, number>>({});
  const [payments, setPayments] = useState<Record<string, string>>({});

  return (
    <section>
      <PanelHeading
        eyebrow="Team purchases"
        title="Invoice requests"
        detail={`${data.invoices.length} requests`}
      />
      {data.invoices.length ? (
        <div className="space-y-4">
          {data.invoices.map((invoice) =>
            (() => {
              const invoiceDetails = getInvoiceDetails(data, invoice.id);
              const outstandingCents = invoiceDetails
                ? invoiceDetails.amountDueCents - invoiceDetails.amountPaidCents
                : 0;
              return (
                <article key={invoice.id} className="border border-border bg-card p-5 md:p-6">
                  <div className="flex flex-col justify-between gap-5 md:flex-row">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-3">
                        <h2 className="font-display text-2xl font-semibold">
                          {invoice.company_name}
                        </h2>
                        <StatusPill value={invoice.status} />
                        {invoiceDetails && (
                          <StatusPill
                            value={
                              outstandingCents === 0
                                ? "paid"
                                : invoiceDetails.amountPaidCents > 0
                                  ? "partially paid"
                                  : "unpaid"
                            }
                          />
                        )}
                      </div>
                      <p className="mt-2 text-sm text-muted-foreground">
                        {invoice.work_email} · {invoice.seats} seats ·{" "}
                        {formatDate(invoice.created_at)}
                      </p>
                      <p className="mt-4 text-sm leading-6">
                        {invoice.message || "No additional details provided."}
                      </p>
                      <p className="mt-2 text-xs text-muted-foreground">
                        Requested by{" "}
                        {data.profiles.find((profile) => profile.id === invoice.user_id)
                          ?.display_name ?? "Unknown learner"}
                      </p>
                    </div>
                    <label className="block min-w-48 text-sm">
                      Request status
                      <select
                        className="admin-control mt-2"
                        value={invoice.status}
                        onChange={(event) =>
                          run(
                            () =>
                              setAdminInvoiceStatus({
                                data: {
                                  id: invoice.id,
                                  status: event.target.value as (typeof statuses)[number],
                                },
                              }),
                            "Invoice request updated.",
                          )
                        }
                      >
                        <option value={invoice.status}>{humanize(invoice.status)}</option>
                        {statuses
                          .filter((status) => status !== invoice.status)
                          .map((status) => (
                            <option key={status} value={status}>
                              {humanize(status)}
                            </option>
                          ))}
                      </select>
                    </label>
                  </div>
                  {invoiceDetails ? (
                    <div className="mt-5 grid gap-3 border-t border-border pt-5 md:grid-cols-[1fr_auto_auto] md:items-end">
                      <div>
                        <p className="font-medium">
                          {invoiceDetails.invoiceNumber} ·{" "}
                          {formatCurrency(invoiceDetails.amountDueCents, invoiceDetails.currency)}
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {invoiceDetails.months} month(s) at{" "}
                          {formatCurrency(invoiceDetails.unitPriceCents, invoiceDetails.currency)}{" "}
                          per seat/month · Due {formatDate(invoiceDetails.dueAt)}
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        className="rounded-none bg-transparent"
                        onClick={() => printInvoice(invoice, invoiceDetails)}
                      >
                        <ArrowDownToLine />
                        Print / save PDF
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        className="rounded-none bg-transparent"
                        disabled={outstandingCents <= 0}
                        onClick={() =>
                          run(
                            () => sendAdminInvoiceReminder({ data: { id: invoice.id } }),
                            "Payment reminder sent.",
                          )
                        }
                      >
                        Send payment reminder
                      </Button>
                      {outstandingCents > 0 && (
                        <div className="flex flex-wrap items-end gap-3 md:col-span-3">
                          <label className="block text-sm">
                            Total paid so far ({invoiceDetails.currency})
                            <input
                              className="admin-control mt-2 w-40"
                              type="number"
                              min="0"
                              max={(invoiceDetails.amountDueCents / 100).toFixed(2)}
                              step="0.01"
                              value={
                                payments[invoice.id] ??
                                (invoiceDetails.amountPaidCents / 100).toFixed(2)
                              }
                              onChange={(event) =>
                                setPayments({ ...payments, [invoice.id]: event.target.value })
                              }
                            />
                          </label>
                          <Button
                            type="button"
                            variant="outline"
                            className="rounded-none bg-transparent"
                            onClick={() => {
                              const paidCents = Math.round(
                                Number(
                                  payments[invoice.id] ??
                                    (invoiceDetails.amountPaidCents / 100).toFixed(2),
                                ) * 100,
                              );
                              if (!Number.isSafeInteger(paidCents) || paidCents < 0) {
                                toast.error("Enter a valid payment amount.");
                                return;
                              }
                              run(
                                () =>
                                  recordAdminInvoicePayment({
                                    data: { id: invoice.id, amountPaidCents: paidCents },
                                  }),
                                "Invoice payment recorded.",
                              );
                            }}
                          >
                            Record payment
                          </Button>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="mt-5 flex flex-wrap items-end gap-3 border-t border-border pt-5">
                      <label className="block text-sm">
                        Billing months
                        <input
                          className="admin-control mt-2 w-28"
                          type="number"
                          min="1"
                          max="24"
                          value={billingMonths[invoice.id] ?? 1}
                          onChange={(event) =>
                            setBillingMonths({
                              ...billingMonths,
                              [invoice.id]: Number(event.target.value),
                            })
                          }
                        />
                      </label>
                      <label className="block text-sm">
                        Due in days
                        <input
                          className="admin-control mt-2 w-28"
                          type="number"
                          min="1"
                          max="90"
                          value={dueDays[invoice.id] ?? 30}
                          onChange={(event) =>
                            setDueDays({ ...dueDays, [invoice.id]: Number(event.target.value) })
                          }
                        />
                      </label>
                      <Button
                        type="button"
                        className="rounded-none"
                        disabled={invoice.status === "declined"}
                        onClick={() =>
                          run(
                            () =>
                              issueAdminInvoice({
                                data: {
                                  id: invoice.id,
                                  months: billingMonths[invoice.id] ?? 1,
                                  dueDays: dueDays[invoice.id] ?? 30,
                                },
                              }),
                            "Invoice issued. Print or save it as PDF.",
                          )
                        }
                      >
                        Issue invoice · GH₵49/seat/month
                      </Button>
                    </div>
                  )}
                </article>
              );
            })(),
          )}
        </div>
      ) : (
        <EmptyState>No invoice requests have been submitted.</EmptyState>
      )}
    </section>
  );
}

type InvoiceDetails = {
  invoiceNumber: string;
  amountDueCents: number;
  amountPaidCents: number;
  unitPriceCents: number;
  currency: "GHS" | "USD";
  months: number;
  issuedAt: string;
  dueAt: string;
};

function getInvoiceDetails(data: AdminData, invoiceId: string): InvoiceDetails | null {
  const issued = data.invoiceEvents.find(
    (event) => event.entity_id === invoiceId && event.action === "INVOICE_ISSUED",
  );
  const metadata = issued?.metadata;
  if (!metadata) return null;
  const invoiceNumber = metadata["invoice_number"];
  const amountDueCents = metadata["amount_due_cents"];
  const unitPriceCents = metadata["unit_price_cents"];
  const currency = metadata["currency"];
  const months = metadata["months"];
  const issuedAt = metadata["issued_at"];
  const dueAt = metadata["due_at"];
  if (
    typeof invoiceNumber !== "string" ||
    typeof amountDueCents !== "number" ||
    typeof unitPriceCents !== "number" ||
    (currency !== "GHS" && currency !== "USD") ||
    typeof months !== "number" ||
    typeof issuedAt !== "string" ||
    typeof dueAt !== "string"
  ) {
    return null;
  }
  const payment = data.invoiceEvents.find(
    (event) => event.entity_id === invoiceId && event.action === "INVOICE_PAYMENT_RECORDED",
  );
  const amountPaid = payment?.metadata["amount_paid_cents"];
  return {
    invoiceNumber,
    amountDueCents,
    amountPaidCents:
      typeof amountPaid === "number" && Number.isSafeInteger(amountPaid) ? amountPaid : 0,
    unitPriceCents,
    currency,
    months,
    issuedAt,
    dueAt,
  };
}

function printInvoice(invoice: AdminData["invoices"][number], details: InvoiceDetails) {
  const escapeHtml = (value: string) =>
    value.replace(/[&<>"']/g, (character) => {
      const entities: Record<string, string> = {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      };
      return entities[character]!;
    });
  const money = (cents: number) => formatCurrency(cents, details.currency);
  const balanceCents = Math.max(0, details.amountDueCents - details.amountPaidCents);
  const printWindow = window.open("", "_blank");
  if (!printWindow) {
    toast.error("Allow pop-ups to print this invoice.");
    return;
  }

  printWindow.document.write(`<!doctype html>
    <html><head><title>${escapeHtml(details.invoiceNumber)}</title>
    <style>
      body{font:16px/1.5 Arial,sans-serif;color:#142330;margin:48px}
      header{display:flex;justify-content:space-between;border-bottom:2px solid #142330;padding-bottom:24px}
      h1{font-size:30px;margin:0}h2{font-size:20px;margin-top:48px}
      .muted{color:#5d6870}.box{margin-top:32px;padding:20px;background:#f4f3ee}
      table{width:100%;border-collapse:collapse;margin-top:32px}
      th,td{text-align:left;padding:14px 10px;border-bottom:1px solid #d5d5d1}
      .total{text-align:right;font-size:22px;font-weight:bold;margin-top:24px}
      @media print{body{margin:20mm}}
    </style></head><body>
    <header><div><h1>Elevate Learning</h1><p class="muted">Team learning invoice</p></div>
    <div><strong>Invoice ${escapeHtml(details.invoiceNumber)}</strong><br>
    Issued ${escapeHtml(formatDate(details.issuedAt))}<br>
    Due ${escapeHtml(formatDate(details.dueAt))}</div></header>
    <h2>${escapeHtml(invoice.company_name)}</h2>
    <p class="muted">${escapeHtml(invoice.work_email)}</p>
    <div class="box">Billing term: ${details.months} month(s)<br>
    Seats: ${invoice.seats}<br>Rate: ${money(details.unitPriceCents)} per seat per month</div>
    <table><thead><tr><th>Description</th><th>Quantity</th><th>Rate</th><th>Total</th></tr></thead>
    <tbody><tr><td>Team learning access (${details.months} month(s))</td>
    <td>${invoice.seats}</td><td>${money(details.months * details.unitPriceCents)}</td>
    <td>${money(details.amountDueCents)}</td></tr></tbody></table>
    <p class="muted">Total: ${money(details.amountDueCents)}<br>
    Payments received: ${money(details.amountPaidCents)}</p>
    <p class="total">Balance due: ${money(balanceCents)}</p>
    <p class="muted">Please contact the academy administrator to arrange payment.</p>
    </body></html>`);
  printWindow.document.close();
  printWindow.focus();
  window.setTimeout(() => printWindow.print(), 250);
}

function ActivityPanel({ data }: { data: AdminData }) {
  return (
    <section>
      <PanelHeading
        eyebrow="Security and changes"
        title="Admin activity"
        detail={`Latest ${data.auditLogs.length} events`}
      />
      <p className="mb-5 text-sm text-muted-foreground">
        First-admin setup, role changes and recorded academy updates. Sign-in events are not
        included.
      </p>
      {data.auditLogs.length ? (
        <div className="overflow-x-auto border border-border bg-card">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead className="bg-secondary text-secondary-foreground">
              <tr>
                {["When", "Actor", "Action", "Entity", "Record"].map((heading) => (
                  <th key={heading} className="px-4 py-3 font-medium">
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.auditLogs.map((entry) => {
                const actor = data.profiles.find((profile) => profile.id === entry.actor_id);
                const recordId = entry.entity_id;
                return (
                  <tr key={entry.id} className="border-t border-border">
                    <td className="whitespace-nowrap px-4 py-4 text-muted-foreground">
                      {formatDate(entry.created_at)}
                    </td>
                    <td className="px-4 py-4">{actor?.display_name ?? "System / database"}</td>
                    <td className="px-4 py-4">
                      <StatusPill value={entry.action} />
                    </td>
                    <td className="px-4 py-4">{humanize(entry.entity_type)}</td>
                    <td className="px-4 py-4 font-mono text-xs text-muted-foreground">
                      {recordId ? recordId.slice(0, 8) : "—"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState>No admin setup or activity events have been recorded yet.</EmptyState>
      )}
    </section>
  );
}

function PanelHeading({
  eyebrow,
  title,
  detail,
}: {
  eyebrow: string;
  title: string;
  detail?: string;
}) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <p className="eyebrow text-primary">{eyebrow}</p>
        <h2 className="mt-3 font-display text-4xl font-semibold tracking-tight">{title}</h2>
      </div>
      {detail && <span className="text-sm text-muted-foreground">{detail}</span>}
    </header>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: ReactElement<{ className?: string }>;
}) {
  return (
    <label className="block text-sm">
      {label}
      {cloneElement(children, {
        className: `admin-control mt-2 ${children.props.className ?? ""}`.trim(),
      })}
    </label>
  );
}

function Checks({
  published,
  onPublished,
  certificate,
  onCertificate,
  preview,
  onPreview,
}: {
  published: boolean;
  onPublished: (value: boolean) => void;
  certificate?: boolean;
  onCertificate?: (value: boolean) => void;
  preview?: boolean;
  onPreview?: (value: boolean) => void;
}) {
  return (
    <div className="flex flex-wrap gap-x-6 gap-y-3 md:col-span-2">
      <label className="inline-flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={published}
          onChange={(e) => onPublished(e.target.checked)}
        />{" "}
        Published
      </label>
      {onCertificate && (
        <label className="inline-flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={certificate}
            onChange={(e) => onCertificate(e.target.checked)}
          />{" "}
          Certificate enabled
        </label>
      )}
      {onPreview && (
        <label className="inline-flex items-center gap-2 text-sm">
          <input type="checkbox" checked={preview} onChange={(e) => onPreview(e.target.checked)} />{" "}
          Preview lesson
        </label>
      )}
    </div>
  );
}

function EmptyState({ children }: { children: ReactNode }) {
  return (
    <div className="border border-dashed border-input px-5 py-12 text-center text-sm text-muted-foreground">
      {children}
    </div>
  );
}

function StatusPill({ value }: { value: string }) {
  return (
    <span className="inline-flex items-center border border-border bg-secondary px-2.5 py-1 text-xs text-secondary-foreground">
      {humanize(value)}
    </span>
  );
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(
    new Date(value),
  );
}

function humanize(value: string) {
  return value.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function csvCell(value: string) {
  const safe = /^[=+\-@]/.test(value) ? `'${value}` : value;
  return `"${safe.replaceAll('"', '""')}"`;
}
