import { useState } from "react";
import { createFileRoute, Link, notFound, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  Check,
  CheckCircle2,
  Clock3,
  FileDown,
  FileText,
  LockKeyhole,
  MessageSquare,
  Play,
  Puzzle,
  Video,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { academyQueryOptions } from "@/lib/academy-query";
import { artColors, formatDuration, formatPrice, type Lesson } from "@/lib/academy-types";
import {
  createCourseEnrollment,
  getMyCourseEnrollment,
  getPublishedCourseLessons,
} from "@/lib/learner.functions";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { discountedPrice } from "@/lib/learning-rules";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/courses/$slug")({
  loader: async ({ context, params }) => {
    const data = await context.queryClient.ensureQueryData(academyQueryOptions);
    const course = data.courses.find((item) => item.slug === params.slug);
    if (!course) throw notFound();
    return course;
  },
  head: ({ loaderData }) => ({
    meta: [
      {
        title: loaderData ? `${loaderData.title} — Elevate Learning` : "Course — Elevate Learning",
      },
      {
        name: "description",
        content: loaderData?.subtitle ?? "Explore this practical Elevate Learning course.",
      },
      {
        property: "og:title",
        content: loaderData ? `${loaderData.title} — Elevate Learning` : "Elevate Learning course",
      },
      {
        property: "og:description",
        content: loaderData?.subtitle ?? "A practical course from Elevate Learning.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      ...(loaderData ? [] : [{ name: "robots", content: "noindex" }]),
    ],
  }),
  notFoundComponent: CourseNotFound,
  component: CourseDetailPage,
});

function CourseNotFound() {
  return (
    <div className="container-wide py-28">
      <p className="eyebrow text-primary">Course not found</p>
      <h1 className="display-section mt-5">This course isn’t on the timetable.</h1>
      <Button asChild className="mt-8 rounded-none">
        <Link to="/courses">Browse all courses</Link>
      </Button>
    </div>
  );
}

function CourseDetailPage() {
  const course = Route.useLoaderData();
  const { slug } = Route.useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { data: academy } = useSuspenseQuery(academyQueryOptions);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [coupon, setCoupon] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState("");
  const [pending, setPending] = useState(false);
  const pricing = discountedPrice(course.price_cents, appliedCoupon);

  const { data: enrollment } = useQuery({
    queryKey: ["enrollment", course.id, user?.id],
    enabled: Boolean(user),
    queryFn: () => getMyCourseEnrollment({ data: { courseId: course.id } }),
  });
  const { data: memberLessons } = useQuery({
    queryKey: ["course-lessons", course.id, user?.id],
    enabled: Boolean(user),
    queryFn: () => getPublishedCourseLessons({ data: { courseId: course.id } }),
  });
  const lessons =
    memberLessons ?? academy.previewLessons.filter((lesson) => lesson.course_id === course.id);
  const sessions = academy.sessions.filter((session) => session.course_id === course.id);
  const pathItems = academy.pathCourses.filter((item) => item.course_id === course.id);
  const prerequisites = pathItems
    .flatMap((item) =>
      academy.pathCourses
        .filter(
          (candidate) => candidate.path_id === item.path_id && candidate.position < item.position,
        )
        .map((candidate) => academy.courses.find((entry) => entry.id === candidate.course_id))
        .filter(Boolean),
    )
    .filter(
      (course, index, array) =>
        course && array.findIndex((entry) => entry?.id === course.id) === index,
    )
    .slice(0, 2);

  async function beginEnrollment() {
    if (!user) return navigate({ to: "/auth", search: { mode: "signup" } });
    if (enrollment) return navigate({ to: "/learn/$courseSlug", params: { courseSlug: slug } });
    setCheckoutOpen(true);
  }

  async function confirmEnrollment() {
    if (!user || !pricing.valid) return;
    setPending(true);
    try {
      await createCourseEnrollment({ data: { courseId: course.id } });
    } catch {
      setPending(false);
      toast.error("We couldn’t create the enrollment. Please try again.");
      return;
    }
    setPending(false);
    await queryClient.invalidateQueries({ queryKey: ["enrollment", course.id, user.id] });
    await queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    setCheckoutOpen(false);
    toast.success("Your demo enrollment is ready. No payment was taken.");
    await navigate({ to: "/learn/$courseSlug", params: { courseSlug: slug } });
  }

  return (
    <>
      <section className="border-b border-border">
        <div className="container-wide py-6">
          <Link
            to="/courses"
            className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-4" />
            All courses
          </Link>
        </div>
        <div className="container-wide grid gap-10 pb-16 pt-6 lg:grid-cols-[1.15fr_0.85fr] lg:pb-24">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <span className="eyebrow bg-primary px-3 py-2 text-primary-foreground">
                {course.category}
              </span>
              <span className="text-sm text-muted-foreground">
                {course.level} · {formatDuration(course.duration_minutes)}
              </span>
            </div>
            <h1 className="mt-8 max-w-4xl font-display text-6xl font-semibold leading-[0.88] tracking-[-0.07em] md:text-8xl">
              {course.title}
            </h1>
            <p className="mt-7 max-w-2xl text-xl leading-8 text-muted-foreground">
              {course.subtitle}
            </p>
            <div className="mt-9 flex items-center gap-4">
              <span
                className={cn(
                  "grid size-12 place-items-center font-display text-xl font-bold text-primary-foreground",
                  artColors[course.art_key],
                )}
              >
                {course.instructor_name
                  .split(" ")
                  .map((name) => name[0])
                  .join("")}
              </span>
              <div>
                <p className="font-medium">{course.instructor_name}</p>
                <p className="text-sm text-muted-foreground">{course.instructor_role}</p>
              </div>
            </div>
          </div>
          <div className={cn("art-tile min-h-[320px] p-7", artColors[course.art_key])}>
            <div className="relative z-10 flex h-full flex-col">
              <span className="font-display text-9xl font-semibold tracking-[-0.1em]">
                {course.title.charAt(0)}
              </span>
              <p className="mt-auto max-w-xs font-display text-2xl font-medium leading-tight">
                Make the next piece of work your best one.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="container-wide grid gap-12 py-16 lg:grid-cols-[1fr_360px] lg:py-24">
        <div>
          <div>
            <p className="eyebrow text-primary">The course</p>
            <h2 className="mt-4 text-4xl font-semibold tracking-[-0.045em]">What you’ll learn</h2>
            <p className="mt-5 max-w-3xl text-lg leading-8 text-muted-foreground">
              {course.description}
            </p>
            <div className="mt-7 flex flex-wrap gap-2">
              {course.skills.map((skill) => (
                <span key={skill} className="border border-input px-3 py-2 text-sm">
                  {skill}
                </span>
              ))}
            </div>
          </div>
          <div className="mt-14">
            <div className="flex items-end justify-between">
              <div>
                <p className="eyebrow text-primary">Your syllabus</p>
                <h2 className="mt-4 text-4xl font-semibold tracking-[-0.045em]">Learn by doing.</h2>
              </div>
              <span className="text-sm text-muted-foreground">
                {lessons.length} {lessons.length === 1 ? "preview" : "lessons"}
              </span>
            </div>
            <div className="mt-7 border-t border-border">
              {lessons.map((lesson, index) => (
                <div
                  key={lesson.id}
                  className="grid grid-cols-[2.5rem_1fr_auto] items-center gap-4 border-b border-border py-5"
                >
                  <span className="grid size-9 place-items-center bg-secondary text-secondary-foreground">
                    <LessonIcon kind={lesson.kind} />
                  </span>
                  <div className="min-w-0">
                    <p className="font-display text-lg font-medium tracking-tight">
                      {lesson.title}
                    </p>
                    <p className="mt-1 truncate text-sm text-muted-foreground">{lesson.summary}</p>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-muted-foreground">
                    <span>{lesson.duration_minutes}m</span>
                    {lesson.is_preview ? (
                      <span className="text-primary">Preview</span>
                    ) : (
                      <LockKeyhole className="size-4" />
                    )}
                  </div>
                </div>
              ))}
            </div>
            {!user && (
              <div className="mt-5 flex items-center gap-3 bg-secondary p-4 text-sm text-secondary-foreground">
                <LockKeyhole className="size-5 shrink-0 text-primary" />
                <p>Sign in to view the complete syllabus and save your work.</p>
              </div>
            )}
          </div>
          {prerequisites.length > 0 && (
            <div className="mt-12">
              <p className="eyebrow text-primary">Recommended sequence</p>
              <h2 className="mt-4 text-3xl font-semibold tracking-tight">
                Build on what came before.
              </h2>
              <p className="mt-3 text-sm leading-6 text-muted-foreground">
                When taken as part of a path, these courses come first. You can still take this
                course independently.
              </p>
              <div className="mt-5 flex flex-wrap gap-3">
                {prerequisites.map(
                  (item) =>
                    item && (
                      <Link
                        key={item.id}
                        to="/courses/$slug"
                        params={{ slug: item.slug }}
                        className="border border-input px-4 py-3 text-sm hover:border-primary"
                      >
                        {item.title}
                      </Link>
                    ),
                )}
              </div>
            </div>
          )}
          {sessions.length > 0 && (
            <div className="mt-12 border border-border bg-card p-6">
              <div className="flex items-center gap-3">
                <MessageSquare className="size-5 text-primary" />
                <p className="eyebrow">Included live session</p>
              </div>
              <h3 className="mt-5 text-2xl font-semibold tracking-tight">{sessions[0]!.title}</h3>
              <p className="mt-3 text-sm leading-6 text-muted-foreground">
                {sessions[0]!.description}
              </p>
              <Button asChild variant="link" className="mt-4 px-0 text-primary">
                <Link to="/live">
                  See session details
                  <ArrowRight />
                </Link>
              </Button>
            </div>
          )}
        </div>
        <aside className="lg:sticky lg:top-28 lg:h-fit">
          <div className="border border-border bg-card p-6">
            <p className="text-sm text-muted-foreground">One-time course access</p>
            <p className="mt-2 font-display text-5xl font-semibold tracking-[-0.06em]">
              {formatPrice(course.price_cents)}
            </p>
            {enrollment && (
              <div className="mt-5">
                <div className="flex justify-between text-xs">
                  <span>Your progress</span>
                  <span>{enrollment.completion_percent}%</span>
                </div>
                <div className="mt-2 h-2 bg-secondary">
                  <div
                    className="h-full bg-primary"
                    style={{ width: `${enrollment.completion_percent}%` }}
                  />
                </div>
              </div>
            )}
            <Button onClick={beginEnrollment} className="mt-6 h-13 w-full rounded-none">
              {enrollment ? "Resume course" : user ? "Preview enrollment" : "Sign in to enroll"}
              <ArrowRight />
            </Button>
            <p className="mt-3 text-center text-xs text-muted-foreground">
              Checkout preview only · no payment is taken
            </p>
            <ul className="mt-7 space-y-4 border-t border-border pt-6 text-sm">
              {[
                "Learn at your own pace",
                "Practical exercises and assessment",
                "Verified course certificate",
                "Downloadable resources",
                "Discussion and instructor feedback",
              ].map((item) => (
                <li key={item} className="flex gap-3">
                  <Check className="size-4 shrink-0 text-primary" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
          <div className="mt-4 flex items-start gap-3 border border-border p-5">
            <Award className="size-5 shrink-0 text-primary" />
            <p className="text-sm leading-6 text-muted-foreground">
              Finish every lesson and assessment to add this credential to your skills transcript.
            </p>
          </div>
        </aside>
      </section>

      <Dialog open={checkoutOpen} onOpenChange={setCheckoutOpen}>
        <DialogContent className="rounded-none border-border bg-card sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-display text-3xl">Enrollment preview</DialogTitle>
            <DialogDescription>
              This checkout is not connected to a payment provider. Creating the demo enrollment is
              free and takes no payment.
            </DialogDescription>
          </DialogHeader>
          <div className="border-y border-border py-5">
            <p className="font-display text-xl font-medium">{course.title}</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {course.instructor_name} · {formatDuration(course.duration_minutes)}
            </p>
          </div>
          <div>
            <label htmlFor="coupon" className="text-sm font-medium">
              Coupon code
            </label>
            <div className="mt-2 flex gap-2">
              <input
                id="coupon"
                value={coupon}
                onChange={(event) => setCoupon(event.target.value)}
                placeholder="Try WELCOME20"
                className="auth-input"
              />
              <Button
                variant="outline"
                className="rounded-none bg-transparent"
                onClick={() => setAppliedCoupon(coupon)}
              >
                Apply
              </Button>
            </div>
            {appliedCoupon && (
              <p
                className={cn("mt-2 text-xs", pricing.valid ? "text-primary" : "text-destructive")}
              >
                {pricing.valid
                  ? "WELCOME20 applied: 20% off."
                  : "That code isn’t recognised. Try WELCOME20."}
              </p>
            )}
          </div>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between text-muted-foreground">
              <span>Course price</span>
              <span>{formatPrice(course.price_cents)}</span>
            </div>
            {pricing.discountPercent > 0 && (
              <div className="flex justify-between text-primary">
                <span>Discount</span>
                <span>−{pricing.discountPercent}%</span>
              </div>
            )}
            <div className="flex justify-between border-t border-border pt-3 font-display text-2xl font-semibold">
              <span>Preview total</span>
              <span>{formatPrice(pricing.priceCents)}</span>
            </div>
          </div>
          <Button
            disabled={pending || !pricing.valid}
            onClick={confirmEnrollment}
            className="h-12 rounded-none"
          >
            {pending ? "Creating…" : "Create demo enrollment"}
            <ArrowRight />
          </Button>
        </DialogContent>
      </Dialog>
    </>
  );
}

function LessonIcon({ kind }: { kind: Lesson["kind"] }) {
  const Icon =
    kind === "video"
      ? Play
      : kind === "resource"
        ? FileDown
        : kind === "exercise"
          ? Puzzle
          : kind === "quiz"
            ? CheckCircle2
            : FileText;
  return <Icon className="size-4" />;
}
