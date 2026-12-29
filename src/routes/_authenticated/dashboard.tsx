import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Award,
  ArrowRight,
  Bell,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  Circle,
  Clock3,
  Download,
  LoaderCircle,
  MessageSquare,
  Trophy,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/use-auth";
import { LearnerNav } from "@/components/learner-nav";
import { Button } from "@/components/ui/button";
import { artColors, formatDuration } from "@/lib/academy-types";
import { downloadCertificate } from "@/lib/certificate";
import { cn } from "@/lib/utils";
import { getDashboardData, markNotificationRead } from "@/lib/dashboard.functions";

type DashboardData = Awaited<ReturnType<typeof getDashboardData>>;

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [{ title: "My Learning — Elevate Learning" }, { name: "robots", content: "noindex" }],
  }),
  component: DashboardPage,
});

function DashboardPage() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ["dashboard", user?.id],
    enabled: Boolean(user),
    queryFn: async (): Promise<DashboardData> => {
      return getDashboardData();
    },
  });

  async function markRead(id: string) {
    try {
      await markNotificationRead({ data: { id } });
    } catch {
      toast.error("Couldn’t update the notification.");
      return;
    }
    await queryClient.invalidateQueries({ queryKey: ["dashboard", user!.id] });
  }

  async function handleSignOut() {
    try {
      await signOut();
      await navigate({ to: "/auth", search: { mode: "signin" } });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn’t sign out. Please try again.");
    }
  }

  if (isLoading || !data)
    return (
      <>
        <LearnerNav />
        <div className="grid min-h-[60vh] place-items-center">
          <LoaderCircle className="size-8 animate-spin text-primary" />
        </div>
      </>
    );
  const active = data.enrollments.filter((item) => item.status !== "completed");
  const nextCourse = active[0] ?? data.enrollments[0];
  const unread = data.notifications.filter((item) => !item.read_at).length;

  return (
    <>
      <LearnerNav />
      <div className="container-wide py-10 lg:py-14">
        <section className="grid gap-8 lg:grid-cols-[1fr_auto] lg:items-end">
          <div>
            <p className="eyebrow text-primary">My learning</p>
            <h1 className="mt-5 font-display text-5xl font-semibold leading-[0.92] tracking-[-0.06em] md:text-7xl">
              KEEP GOING,
              <br />
              {data.displayName.toUpperCase()}.
            </h1>
            <p className="mt-5 max-w-xl text-muted-foreground">
              Your courses, live sessions, feedback and credentials—all in one place.
            </p>
          </div>
          <div className="flex gap-3">
            <Button asChild className="rounded-none">
              <Link to="/courses">
                Find a course
                <ArrowRight />
              </Link>
            </Button>
            <Button
              variant="outline"
              className="rounded-none bg-transparent"
              onClick={handleSignOut}
            >
              Sign out
            </Button>
          </div>
        </section>
        <section className="mt-12 grid grid-cols-2 border border-border bg-card md:grid-cols-4">
          {[
            [data.enrollments.length, "Courses enrolled"],
            [`${active.length}`, "In progress"],
            [data.certificateCount, "Certificates"],
            [data.badgeCount, "Badges earned"],
          ].map(([value, label], index) => (
            <div
              key={label}
              className={cn(
                "p-6",
                index > 0 && "border-l border-border",
                index === 2 && "border-l-0 border-t md:border-l md:border-t-0",
                index === 3 && "border-t md:border-t-0",
              )}
            >
              <p className="font-display text-4xl font-semibold tracking-tight md:text-5xl">
                {value}
              </p>
              <p className="mt-2 text-xs text-muted-foreground md:text-sm">{label}</p>
            </div>
          ))}
        </section>
        {nextCourse ? (
          <section className="mt-8 grid border border-border bg-card lg:grid-cols-[1fr_280px]">
            <div className="p-7 md:p-10">
              <p className="eyebrow text-primary">
                {nextCourse.status === "completed"
                  ? "Completed course"
                  : "Resume where you left off"}
              </p>
              <h2 className="mt-5 max-w-2xl text-4xl font-semibold leading-none tracking-[-0.05em]">
                {nextCourse.course.title}
              </h2>
              <p className="mt-4 text-muted-foreground">{nextCourse.course.subtitle}</p>
              <div className="mt-8">
                <div className="flex justify-between text-sm">
                  <span>{nextCourse.completion_percent}% complete</span>
                  <span>{formatDuration(nextCourse.course.duration_minutes)}</span>
                </div>
                <div className="mt-3 h-3 bg-secondary">
                  <div
                    className="h-full bg-primary"
                    style={{ width: `${nextCourse.completion_percent}%` }}
                  />
                </div>
              </div>
              <Button asChild className="mt-8 h-12 rounded-none">
                <Link to="/learn/$courseSlug" params={{ courseSlug: nextCourse.course.slug }}>
                  {nextCourse.status === "completed" ? "Review course" : "Continue learning"}
                  <ArrowRight />
                </Link>
              </Button>
            </div>
            <div
              className={cn(
                "art-tile min-h-56 p-7",
                artColors[
                  nextCourse.course.art_key as "lime" | "violet" | "orange" | "blue" | "pink"
                ],
              )}
            >
              <BookOpen className="relative z-10 size-12" />
              <span className="absolute bottom-6 left-7 z-10 font-display text-7xl font-semibold">
                {nextCourse.completion_percent}%
              </span>
            </div>
          </section>
        ) : (
          <section className="mt-8 border border-dashed border-input py-16 text-center">
            <BookOpen className="mx-auto size-9 text-primary" />
            <h2 className="mt-5 text-3xl font-semibold tracking-tight">
              Your first chapter starts here.
            </h2>
            <p className="mx-auto mt-3 max-w-md text-muted-foreground">
              Choose a course or follow a complete learning path. We’ll save every step.
            </p>
            <Button asChild className="mt-7 rounded-none">
              <Link to="/paths">
                Explore learning paths
                <ArrowRight />
              </Link>
            </Button>
          </section>
        )}
        <div className="mt-12 grid gap-8 lg:grid-cols-[1.2fr_0.8fr]">
          <section>
            <div className="flex items-center justify-between">
              <h2 className="text-3xl font-semibold tracking-tight">Your courses</h2>
              <Link to="/courses" className="text-sm text-primary">
                Add another
              </Link>
            </div>
            <div className="mt-5 border-t border-border">
              {data.enrollments.map((item) => (
                <Link
                  key={item.id}
                  to="/learn/$courseSlug"
                  params={{ courseSlug: item.course.slug }}
                  className="group grid grid-cols-[3rem_minmax(0,1fr)_auto] items-center gap-4 border-b border-border py-5"
                >
                  <span
                    className={cn(
                      "grid size-11 place-items-center font-display text-lg font-bold text-primary-foreground",
                      artColors[
                        item.course.art_key as "lime" | "violet" | "orange" | "blue" | "pink"
                      ],
                    )}
                  >
                    {item.course.title.charAt(0)}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate font-display text-lg font-medium">{item.course.title}</p>
                    <div className="mt-2 flex items-center gap-3">
                      <div className="h-1.5 w-24 bg-secondary">
                        <div
                          className="h-full bg-primary"
                          style={{ width: `${item.completion_percent}%` }}
                        />
                      </div>
                      <span className="text-xs text-muted-foreground">
                        {item.completion_percent}%
                      </span>
                    </div>
                  </div>
                  <ChevronRight className="size-5 text-muted-foreground group-hover:text-primary" />
                </Link>
              ))}
            </div>
          </section>
          <section className="border border-border bg-card">
            <div className="flex items-center justify-between border-b border-border p-5">
              <h2 className="font-display text-xl font-semibold">Notifications</h2>
              <span className="flex items-center gap-2 text-xs text-muted-foreground">
                <Bell className="size-4" />
                {unread} unread
              </span>
            </div>
            {data.notifications.length ? (
              <div>
                {data.notifications.map((item) => (
                  <div
                    key={item.id}
                    className={cn(
                      "border-b border-border p-5 last:border-0",
                      !item.read_at && "bg-secondary/40",
                    )}
                  >
                    <div className="flex items-start gap-3">
                      <span
                        className={cn(
                          "mt-1.5 size-2 shrink-0 rounded-full",
                          item.read_at ? "bg-muted-foreground" : "bg-primary",
                        )}
                      />
                      <div>
                        <p className="text-sm font-medium">{item.title}</p>
                        <p className="mt-2 text-xs leading-5 text-muted-foreground">{item.body}</p>
                        {!item.read_at && (
                          <button
                            onClick={() => markRead(item.id)}
                            className="mt-3 text-xs text-primary underline underline-offset-4"
                          >
                            Mark as read
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-8 text-center text-sm text-muted-foreground">
                <Bell className="mx-auto mb-3 size-6" />
                You’re all caught up.
              </div>
            )}
          </section>
        </div>
        <section id="certificates" className="mt-12">
          <div className="flex items-center justify-between">
            <h2 className="text-3xl font-semibold tracking-tight">Your certificates</h2>
            <span className="text-sm text-muted-foreground">{data.certificates.length} earned</span>
          </div>
          {data.certificates.length ? (
            <div className="mt-5 grid gap-4 md:grid-cols-2">
              {data.certificates.map((certificate) => (
                <article
                  key={certificate.credential_id}
                  className="flex flex-col justify-between gap-5 border border-border bg-card p-6 sm:flex-row sm:items-center"
                >
                  <div className="flex items-start gap-4">
                    <Award className="mt-1 size-6 shrink-0 text-primary" />
                    <div>
                      <h3 className="font-display text-xl font-semibold">
                        {certificate.course_title}
                      </h3>
                      <p className="mt-2 text-xs text-muted-foreground">
                        Issued{" "}
                        {new Intl.DateTimeFormat("en", { dateStyle: "medium" }).format(
                          new Date(certificate.issued_at),
                        )}
                        {certificate.expires_at &&
                          ` · Valid through ${new Intl.DateTimeFormat("en", {
                            dateStyle: "medium",
                          }).format(new Date(certificate.expires_at))}`}
                      </p>
                      <a
                        href={`/verify/${encodeURIComponent(certificate.verification_code)}`}
                        className="mt-2 inline-block text-xs text-primary underline underline-offset-4"
                      >
                        Verify credential
                      </a>
                    </div>
                  </div>
                  <Button
                    variant="outline"
                    className="rounded-none bg-transparent"
                    onClick={() =>
                      downloadCertificate({
                        learnerName: data.displayName,
                        courseTitle: certificate.course_title,
                        credentialId: certificate.credential_id,
                        verificationCode: certificate.verification_code,
                        issuedAt: certificate.issued_at,
                        expiresAt: certificate.expires_at,
                      })
                    }
                  >
                    <Download />
                    Download
                  </Button>
                </article>
              ))}
            </div>
          ) : (
            <div className="mt-5 border border-dashed border-input p-6 text-sm text-muted-foreground">
              Finish all published lessons in a certificate-enabled course to earn your first
              certificate.
            </div>
          )}
        </section>
        <section className="mt-12">
          <div className="flex items-center justify-between">
            <h2 className="text-3xl font-semibold tracking-tight">Coming up live</h2>
            <Link to="/live" className="text-sm text-primary">
              All sessions
            </Link>
          </div>
          {data.registrations.length ? (
            <div className="mt-5 grid gap-4 md:grid-cols-2">
              {data.registrations.slice(0, 2).map(({ session }) => (
                <div key={session.id} className="border border-border bg-card p-6">
                  <p className="eyebrow text-primary">{session.session_type}</p>
                  <h3 className="mt-4 text-2xl font-semibold tracking-tight">{session.title}</h3>
                  <p className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
                    <CalendarDays className="size-4" />
                    {new Intl.DateTimeFormat("en", {
                      dateStyle: "medium",
                      timeStyle: "short",
                      timeZone: "UTC",
                    }).format(new Date(session.starts_at))}
                  </p>
                  {session.meeting_url && (
                    <Button asChild className="mt-4 rounded-none">
                      <a href={session.meeting_url} target="_blank" rel="noopener noreferrer">
                        Join {session.meeting_provider}
                        <ArrowRight />
                      </a>
                    </Button>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="mt-5 flex flex-col items-start justify-between gap-5 border border-border p-6 sm:flex-row sm:items-center">
              <p className="text-sm text-muted-foreground">
                No reserved sessions yet. A live workshop is a great way to unstuck your current
                project.
              </p>
              <Button asChild variant="outline" className="rounded-none bg-transparent">
                <Link to="/live">Browse sessions</Link>
              </Button>
            </div>
          )}
        </section>
        <section className="mt-12 grid gap-4 md:grid-cols-3">
          <QuickLink
            to="/courses"
            icon={MessageSquare}
            title="Find your next course"
            body="Browse practical courses and preview your enrollment."
          />
          <QuickLink
            to="/live"
            icon={Trophy}
            title="Join a live session"
            body="Reserve a place in an upcoming workshop or Q&A."
          />
          <QuickLink
            to="/paths"
            icon={CheckCircle2}
            title="Follow a learning path"
            body="Build skills in a structured, guided sequence."
          />
        </section>
      </div>
    </>
  );
}

function QuickLink({
  to,
  icon: Icon,
  title,
  body,
}: {
  to: "/courses" | "/live" | "/paths";
  icon: typeof MessageSquare;
  title: string;
  body: string;
}) {
  return (
    <Link to={to} className="group border border-border bg-card p-6 hover:border-primary">
      <Icon className="size-6 text-primary" />
      <h3 className="mt-5 text-xl font-semibold">{title}</h3>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">{body}</p>
      <ArrowRight className="mt-5 size-5 transition-transform group-hover:translate-x-1" />
    </Link>
  );
}
