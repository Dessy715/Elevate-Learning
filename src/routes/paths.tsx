import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowRight, ArrowUpRight, CheckCircle2 } from "lucide-react";
import { academyQueryOptions } from "@/lib/academy-query";
import { formatDuration } from "@/lib/academy-types";
import { getEducationalCover } from "@/lib/educational-cover";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/paths")({
  loader: ({ context }) => context.queryClient.ensureQueryData(academyQueryOptions),
  head: () => ({
    meta: [
      { title: "Guided Learning Paths — Elevate Learning" },
      {
        name: "description",
        content:
          "Curated routes from first principles to a verified credential, with every course in the right order.",
      },
      { property: "og:title", content: "Guided Learning Paths — Elevate Learning" },
      {
        property: "og:description",
        content: "Follow a clear route, complete practical work and earn a path credential.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PathsPage,
});

function PathsPage() {
  const { data } = useSuspenseQuery(academyQueryOptions);
  return (
    <>
      <section className="border-b border-border">
        <div className="container-wide grid gap-8 py-20 lg:grid-cols-[1.4fr_0.6fr] lg:items-end lg:py-28">
          <div>
            <p className="eyebrow text-primary">Structured learning paths</p>
            <h1 className="display-hero mt-7">
              DIRECTION
              <br />
              <span className="text-stroke">BEATS</span>
              <br />
              MORE CONTENT.
            </h1>
          </div>
          <p className="max-w-md text-lg leading-8 text-muted-foreground">
            Choose the outcome. We’ll sequence the courses, practice, feedback and credentials that
            get you there.
          </p>
        </div>
      </section>
      <section className="container-wide space-y-8 py-16 lg:py-24">
        {data.paths.map((path, pathIndex) => {
          const items = data.pathCourses
            .filter((item) => item.path_id === path.id)
            .sort((a, b) => a.position - b.position);
          const courses = items
            .map((item) => data.courses.find((course) => course.id === item.course_id))
            .filter(Boolean);
          const totalMinutes = courses.reduce(
            (sum, course) => sum + (course?.duration_minutes ?? 0),
            0,
          );
          return (
            <article
              key={path.id}
              className="group enter-up border border-border bg-card transition-all duration-300 hover:-translate-y-1 hover:shadow-lg"
              style={{ animationDelay: `${pathIndex * 100}ms` }}
            >
              <div className="grid lg:grid-cols-[0.75fr_1.25fr]">
                <div className="relative isolate min-h-[320px] overflow-hidden bg-muted lg:min-h-full">
                  <img
                    src={getEducationalCover(
                      path.eyebrow,
                      [path.title, path.description, path.outcome],
                      path.art_key,
                    )}
                    alt=""
                    aria-hidden="true"
                    className="absolute inset-0 size-full object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-black/20" />
                  <div className="relative z-10 flex min-h-[320px] flex-col p-8 text-white lg:h-full">
                    <span className="font-display text-8xl font-semibold tracking-[-0.08em]">
                      0{pathIndex + 1}
                    </span>
                    <div className="mt-auto">
                      <p className="eyebrow text-white">{path.eyebrow}</p>
                      <p className="mt-4 max-w-xs font-display text-2xl font-medium leading-tight">
                        {path.outcome}
                      </p>
                    </div>
                  </div>
                </div>
                <div className="p-7 md:p-10">
                  <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                    <span className="bg-secondary px-3 py-1.5 text-secondary-foreground">
                      {path.level}
                    </span>
                    <span>{courses.length} courses</span>
                    <span>·</span>
                    <span>{formatDuration(totalMinutes)}</span>
                  </div>
                  <h2 className="mt-6 max-w-2xl text-4xl font-semibold leading-[0.95] tracking-[-0.055em] md:text-5xl">
                    {path.title}
                  </h2>
                  <p className="mt-5 max-w-2xl leading-7 text-muted-foreground">
                    {path.description}
                  </p>
                  <div className="mt-8 border-t border-border">
                    {courses.map(
                      (course, index) =>
                        course && (
                          <Link
                            key={course.id}
                            to="/courses/$slug"
                            params={{ slug: course.slug }}
                            className="group grid gap-3 border-b border-border py-5 sm:grid-cols-[2.5rem_1fr_auto] sm:items-center"
                          >
                            <span className="text-xs text-primary">STEP {index + 1}</span>
                            <div>
                              <p className="font-display text-xl font-medium tracking-tight">
                                {course.title}
                              </p>
                              <p className="mt-1 text-xs text-muted-foreground">
                                {course.skills.join(" · ")}
                              </p>
                            </div>
                            <ArrowUpRight className="hidden size-5 text-muted-foreground group-hover:text-primary sm:block" />
                          </Link>
                        ),
                    )}
                  </div>
                  <div className="mt-7 flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
                    <p className="flex items-center gap-2 text-sm text-muted-foreground">
                      <CheckCircle2 className="size-4 text-primary" />
                      Path credential on completion
                    </p>
                    <Button asChild className="rounded-none">
                      <Link
                        to="/courses/$slug"
                        params={{ slug: courses[0]?.slug ?? "product-strategy-foundations" }}
                      >
                        Start with step one
                        <ArrowRight />
                      </Link>
                    </Button>
                  </div>
                </div>
              </div>
            </article>
          );
        })}
      </section>
    </>
  );
}
