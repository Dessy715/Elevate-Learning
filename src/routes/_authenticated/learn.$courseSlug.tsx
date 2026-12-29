import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronRight,
  Circle,
  Download,
  FileText,
  HelpCircle,
  LoaderCircle,
  LockKeyhole,
  MessageSquare,
  Play,
  Puzzle,
  RotateCcw,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/use-auth";
import type { Course, Lesson } from "@/lib/academy-types";
import { downloadCertificate } from "@/lib/certificate";
import { isHttpUrl } from "@/lib/lesson-content";
import { Button } from "@/components/ui/button";
import { Brand } from "@/components/brand";
import { cn } from "@/lib/utils";
import { getLearnCourseData, saveLessonProgress, saveQuizAttempt } from "@/lib/learn.functions";

type LearnData = Awaited<ReturnType<typeof getLearnCourseData>>;

export const Route = createFileRoute("/_authenticated/learn/$courseSlug")({
  head: () => ({
    meta: [
      { title: "Course workspace — Elevate Learning" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: LearnPage,
});

function LearnPage() {
  const { courseSlug } = Route.useParams();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [exerciseResponse, setExerciseResponse] = useState("");
  const [answers, setAnswers] = useState<number[]>([]);
  const [pending, setPending] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["learn-course", courseSlug, user?.id],
    enabled: Boolean(user),
    queryFn: async (): Promise<LearnData> => {
      return getLearnCourseData({ data: { courseSlug } });
    },
  });

  const completedIds = useMemo(
    () =>
      new Set(
        data?.progress
          .filter((item) => item.status === "completed")
          .map((item) => item.lesson_id) ?? [],
      ),
    [data?.progress],
  );
  const selected = data?.lessons.find((lesson) => lesson.id === selectedId) ?? data?.lessons[0];
  const selectedProgress = data?.progress.find((item) => item.lesson_id === selected?.id);
  const selectedIndex = data?.lessons.findIndex((lesson) => lesson.id === selected?.id) ?? 0;

  useEffect(() => {
    if (!data?.lessons.length || selectedId) return;
    const resumeId = data.enrollment?.last_lesson_id;
    const next =
      data.lessons.find((lesson) => lesson.id === resumeId) ??
      data.lessons.find((lesson) => !completedIds.has(lesson.id)) ??
      data.lessons[0];
    if (next) setSelectedId(next.id);
  }, [data, completedIds, selectedId]);

  useEffect(() => {
    setExerciseResponse(selectedProgress?.exercise_response ?? "");
    setAnswers(selected?.content.questions?.map(() => -1) ?? []);
  }, [selected?.content.questions, selected?.id, selectedProgress?.exercise_response]);

  function isLocked(index: number) {
    if (index <= 0) return false;
    const previous = data?.lessons[index - 1];
    return previous ? !completedIds.has(previous.id) : false;
  }

  async function saveProgress(score?: number) {
    if (!user || !selected || !data?.enrollment) return;
    setPending(true);
    let result: Awaited<ReturnType<typeof saveLessonProgress>>;
    try {
      result = await saveLessonProgress({
        data: {
          lessonId: selected.id,
          status: "completed",
          exerciseResponse: selected.kind === "exercise" ? exerciseResponse : null,
          score: score ?? null,
          completedAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      });
    } catch {
      toast.error("Your progress couldn’t be saved. Please try again.");
      setPending(false);
      return;
    }
    setPending(false);
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["learn-course", courseSlug, user.id] }),
      queryClient.invalidateQueries({ queryKey: ["dashboard", user.id] }),
      queryClient.invalidateQueries({ queryKey: ["credentials", user.id] }),
    ]);
    toast.success(
      result.certificate
        ? "Course complete! Your certificate has been issued."
        : score === undefined
          ? "Lesson complete. Progress saved."
          : "Assessment passed. Progress saved.",
    );
    const next = data.lessons[selectedIndex + 1];
    if (next) setSelectedId(next.id);
  }

  async function submitQuiz() {
    if (!selected?.content.questions || !user) return;
    if (answers.some((answer) => answer === -1)) {
      toast.info("Answer every question before submitting.");
      return;
    }
    let result: Awaited<ReturnType<typeof saveQuizAttempt>>;
    try {
      result = await saveQuizAttempt({
        data: {
          lessonId: selected.id,
          answers,
        },
      });
    } catch {
      toast.error("Couldn’t save this attempt. Please try again.");
      return;
    }
    if (!result.passed) {
      toast.info(
        `You scored ${result.score}%. Review the lesson and try again; 70% is needed to pass.`,
      );
      return;
    }
    await saveProgress(result.score);
  }

  function downloadResource() {
    if (!selected?.content.body) return;
    const blob = new Blob([selected.content.body], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = selected.content.resourceName ?? "elevate-resource.txt";
    anchor.click();
    URL.revokeObjectURL(url);
  }

  if (isLoading)
    return (
      <div className="grid min-h-screen place-items-center">
        <LoaderCircle className="size-8 animate-spin text-primary" />
        <span className="sr-only">Loading your course</span>
      </div>
    );
  if (error || !data)
    return (
      <div className="container-wide grid min-h-screen place-items-center py-16 text-center">
        <div>
          <h1 className="text-4xl font-semibold">We couldn’t open this course.</h1>
          <Button onClick={() => refetch()} className="mt-6 rounded-none">
            <RotateCcw />
            Try again
          </Button>
        </div>
      </div>
    );
  if (!data.enrollment)
    return (
      <div className="container-wide grid min-h-screen place-items-center py-16">
        <div className="max-w-lg text-center">
          <BookOpen className="mx-auto size-10 text-primary" />
          <h1 className="mt-6 text-4xl font-semibold tracking-tight">
            Enroll to open the workspace.
          </h1>
          <p className="mt-4 text-muted-foreground">
            This course’s lessons, assessments and saved work become available after enrollment.
          </p>
          <Button asChild className="mt-7 rounded-none">
            <Link to="/courses/$slug" params={{ slug: courseSlug }}>
              View course enrollment
              <ArrowRight />
            </Link>
          </Button>
        </div>
      </div>
    );

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-40 border-b border-border bg-background">
        <div className="flex min-h-[72px] items-center gap-4 px-4 md:px-6">
          <Brand className="hidden md:inline-flex" />
          <Link
            to="/dashboard"
            className="grid size-10 shrink-0 place-items-center border border-border md:hidden"
            aria-label="Back to dashboard"
          >
            <ArrowLeft />
          </Link>
          <div className="hidden h-8 w-px bg-border md:block" />
          <div className="min-w-0 flex-1">
            <p className="truncate font-display text-sm font-medium md:text-base">
              {data.course.title}
            </p>
            <p className="text-xs text-muted-foreground">
              {data.enrollment.completion_percent}% complete
            </p>
          </div>
          <div className="hidden h-2 w-40 bg-secondary sm:block">
            <div
              className="h-full bg-primary transition-[width]"
              style={{ width: `${data.enrollment.completion_percent}%` }}
            />
          </div>
          <Button asChild variant="ghost" className="hidden sm:inline-flex">
            <Link to="/dashboard">Exit course</Link>
          </Button>
          <Button
            variant="outline"
            className="rounded-none bg-transparent lg:hidden"
            onClick={() => setSidebarOpen((value) => !value)}
          >
            Lessons
          </Button>
        </div>
      </header>
      <div className="grid lg:grid-cols-[340px_minmax(0,1fr)]">
        <aside
          className={cn(
            "border-b border-border bg-surface lg:min-h-[calc(100vh-72px)] lg:border-b-0 lg:border-r",
            sidebarOpen ? "block" : "hidden lg:block",
          )}
        >
          <div className="p-6">
            <p className="eyebrow text-primary">Course content</p>
            <p className="mt-3 text-sm text-muted-foreground">
              Complete each lesson to unlock the next.
            </p>
          </div>
          <nav aria-label="Course lessons">
            {data.lessons.map((lesson, index) => {
              const complete = completedIds.has(lesson.id);
              const locked = isLocked(index);
              return (
                <button
                  key={lesson.id}
                  disabled={locked}
                  onClick={() => {
                    setSelectedId(lesson.id);
                    setSidebarOpen(false);
                  }}
                  className={cn(
                    "grid w-full grid-cols-[2rem_minmax(0,1fr)_auto] items-start gap-3 border-t border-border px-6 py-5 text-left transition-colors",
                    selected?.id === lesson.id ? "bg-secondary" : "hover:bg-secondary/50",
                    locked && "cursor-not-allowed opacity-45",
                  )}
                >
                  <span
                    className={cn(
                      "mt-0.5 grid size-7 place-items-center",
                      complete ? "bg-primary text-primary-foreground" : "border border-input",
                    )}
                  >
                    {complete ? (
                      <Check className="size-4" />
                    ) : locked ? (
                      <LockKeyhole className="size-3.5" />
                    ) : (
                      <span className="text-xs">{index + 1}</span>
                    )}
                  </span>
                  <span className="min-w-0">
                    <span className="block font-display text-sm font-medium leading-tight">
                      {lesson.title}
                    </span>
                    <span className="mt-2 block text-xs capitalize text-muted-foreground">
                      {lesson.kind} · {lesson.duration_minutes}m
                    </span>
                  </span>
                  <ChevronRight className="mt-1 size-4 text-muted-foreground" />
                </button>
              );
            })}
          </nav>
          <div className="p-6">
            <Link
              to="/courses/$slug"
              params={{ slug: courseSlug }}
              className="flex items-center gap-3 border border-border p-4 text-sm hover:border-primary"
            >
              <MessageSquare className="size-5 text-primary" />
              View course details
            </Link>
          </div>
        </aside>
        <main className="min-w-0">
          <div className="mx-auto max-w-4xl px-5 py-10 md:px-10 md:py-16">
            {data.enrollment.completion_percent === 100 && (
              <div className="mb-8 flex flex-col gap-5 border border-primary bg-primary/10 p-6 sm:flex-row sm:items-center">
                <Award className="size-8 shrink-0 text-primary" />
                <div className="flex-1">
                  <h2 className="font-display text-2xl font-semibold">
                    Course complete. Excellent work.
                  </h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {data.course.certificate_enabled
                      ? data.certificate
                        ? "Your verified certificate is ready to download."
                        : "Your course is complete. Your certificate is being prepared."
                      : "You’ve completed every published lesson in this course."}
                  </p>
                </div>
                {data.certificate ? (
                  <Button
                    className="rounded-none"
                    onClick={() =>
                      downloadCertificate({
                        learnerName: data.learnerName,
                        courseTitle: data.course.title,
                        credentialId: data.certificate!.credential_id,
                        verificationCode: data.certificate!.verification_code,
                        issuedAt: data.certificate!.issued_at,
                      })
                    }
                  >
                    Download certificate
                    <Download />
                  </Button>
                ) : (
                  <Button asChild className="rounded-none">
                    <Link to="/dashboard">
                      Back to my learning
                      <ArrowRight />
                    </Link>
                  </Button>
                )}
              </div>
            )}
            {selected && (
              <article key={selected.id} className="enter-up">
                <div className="flex items-center gap-3">
                  <span className="eyebrow text-primary">
                    Lesson {selectedIndex + 1} of {data.lessons.length}
                  </span>
                  <span className="h-px flex-1 bg-border" />
                  <span className="text-xs uppercase text-muted-foreground">{selected.kind}</span>
                </div>
                <h1 className="mt-6 font-display text-5xl font-semibold leading-[0.95] tracking-[-0.055em] md:text-6xl">
                  {selected.title}
                </h1>
                <p className="mt-5 text-lg leading-8 text-muted-foreground">{selected.summary}</p>
                <div className="mt-10">
                  <LessonBody
                    lesson={selected}
                    response={exerciseResponse}
                    setResponse={setExerciseResponse}
                    answers={answers}
                    setAnswers={setAnswers}
                    onDownload={downloadResource}
                  />
                </div>
                <div className="mt-10 flex flex-col gap-4 border-t border-border pt-7 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    {selectedProgress?.score !== null && selectedProgress?.score !== undefined && (
                      <p className="text-sm text-muted-foreground">
                        Latest saved score:{" "}
                        <strong className="text-foreground">{selectedProgress.score}%</strong>
                      </p>
                    )}
                  </div>
                  {selected.kind === "quiz" ? (
                    <Button onClick={submitQuiz} disabled={pending} className="h-12 rounded-none">
                      {pending ? "Saving…" : "Submit assessment"}
                      <ArrowRight />
                    </Button>
                  ) : (
                    <Button
                      onClick={() => saveProgress()}
                      disabled={
                        pending ||
                        (selected.kind === "exercise" && exerciseResponse.trim().length < 20)
                      }
                      className="h-12 rounded-none"
                    >
                      {pending
                        ? "Saving…"
                        : selectedProgress?.status === "completed"
                          ? "Update & complete"
                          : selected.kind === "exercise"
                            ? "Submit exercise"
                            : "Mark complete & continue"}
                      <ArrowRight />
                    </Button>
                  )}
                </div>
                {selected.kind === "exercise" && exerciseResponse.trim().length < 20 && (
                  <p className="mt-3 text-right text-xs text-muted-foreground">
                    Add at least 20 characters so there’s enough substance for feedback.
                  </p>
                )}
              </article>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}

function LessonBody({
  lesson,
  response,
  setResponse,
  answers,
  setAnswers,
  onDownload,
}: {
  lesson: Lesson;
  response: string;
  setResponse: (value: string) => void;
  answers: number[];
  setAnswers: (value: number[]) => void;
  onDownload: () => void;
}) {
  const resourceUrl = lesson.content.resourceUrl;
  const hasResourceUrl = Boolean(resourceUrl && isHttpUrl(resourceUrl));

  if (lesson.kind === "video")
    return (
      <div>
        <div className="aspect-video overflow-hidden bg-surface">
          <video controls preload="metadata" className="size-full" src={lesson.content.videoUrl}>
            Your browser does not support embedded video.
          </video>
        </div>
        <p className="mt-6 whitespace-pre-line leading-8 text-muted-foreground">
          {lesson.content.body}
        </p>
      </div>
    );
  if (lesson.kind === "resource")
    return (
      <div className="space-y-3">
        {hasResourceUrl && resourceUrl && (
          <a
            href={resourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="group flex w-full items-center gap-5 border border-border bg-card p-6 text-left hover:border-primary"
          >
            <span className="grid size-14 place-items-center bg-primary text-primary-foreground">
              <Download />
            </span>
            <span className="flex-1">
              <span className="block font-display text-xl font-semibold">
                {lesson.content.resourceName}
              </span>
              <span className="mt-1 block text-sm text-muted-foreground">
                Open resource in a new tab
              </span>
            </span>
            <ArrowRight />
          </a>
        )}
        {lesson.content.body && (
          <button
            onClick={onDownload}
            className="group flex w-full items-center gap-5 border border-border bg-card p-6 text-left hover:border-primary"
          >
            <span className="grid size-14 place-items-center bg-primary text-primary-foreground">
              <Download />
            </span>
            <span className="flex-1">
              <span className="block font-display text-xl font-semibold">
                {lesson.content.resourceName}
              </span>
              <span className="mt-1 block text-sm text-muted-foreground">
                Plain text · download and keep
              </span>
            </span>
            <ArrowRight />
          </button>
        )}
        {!hasResourceUrl && !lesson.content.body && (
          <p className="border border-border bg-card p-6 text-sm text-muted-foreground">
            This resource is not available yet.
          </p>
        )}
      </div>
    );
  if (lesson.kind === "exercise")
    return (
      <div className="border border-border bg-card p-6 md:p-8">
        <div className="flex items-center gap-3">
          <Puzzle className="size-5 text-primary" />
          <h2 className="font-display text-2xl font-semibold">Your working canvas</h2>
          {lesson.content.graded && (
            <span className="ml-auto bg-secondary px-3 py-1 text-xs">Instructor review</span>
          )}
        </div>
        <p className="mt-5 leading-7 text-muted-foreground">{lesson.content.prompt}</p>
        <label htmlFor="exercise-response" className="mt-7 block text-sm font-medium">
          Your response
        </label>
        <textarea
          id="exercise-response"
          value={response}
          onChange={(event) => setResponse(event.target.value)}
          placeholder={lesson.content.placeholder}
          className="auth-input mt-2 min-h-64 resize-y leading-7"
        />
        <p className="mt-2 text-xs text-muted-foreground">
          Your response is saved to your private learning record when you submit.
        </p>
      </div>
    );
  if (lesson.kind === "quiz")
    return (
      <div className="space-y-7">
        {lesson.content.questions?.map((question, questionIndex) => (
          <fieldset key={question.question} className="border border-border bg-card p-6">
            <legend className="px-2 font-display text-xl font-semibold">
              {questionIndex + 1}. {question.question}
            </legend>
            <div className="mt-4 space-y-3">
              {question.options.map((option, optionIndex) => (
                <label
                  key={option}
                  className={cn(
                    "flex cursor-pointer items-center gap-3 border border-input p-4 text-sm transition-colors",
                    answers[questionIndex] === optionIndex && "border-primary bg-primary/10",
                  )}
                >
                  <input
                    type="radio"
                    name={`question-${questionIndex}`}
                    checked={answers[questionIndex] === optionIndex}
                    onChange={() => {
                      const next = [...answers];
                      next[questionIndex] = optionIndex;
                      setAnswers(next);
                    }}
                    className="size-4 accent-[var(--primary)]"
                  />
                  {option}
                </label>
              ))}
            </div>
          </fieldset>
        ))}
      </div>
    );
  return (
    <div className="prose-like border-l-2 border-primary pl-6 text-lg leading-9 whitespace-pre-line text-muted-foreground">
      {lesson.content.body}
    </div>
  );
}
