import { Link } from "@tanstack/react-router";
import { ArrowUpRight, Clock3, Layers3 } from "lucide-react";
import { type Course, formatDuration, formatPrice } from "@/lib/academy-types";
import { getEducationalCover } from "@/lib/educational-cover";

export function CourseCard({ course, index = 0 }: { course: Course; index?: number }) {
  return (
    <Link
      to="/courses/$slug"
      params={{ slug: course.slug }}
      className="group enter-up flex h-full flex-col border border-border bg-card transition-transform duration-300 hover:-translate-y-1 focus-visible:-translate-y-1"
      style={{ animationDelay: `${Math.min(index, 5) * 85}ms` }}
    >
      <div className="relative isolate aspect-[1.45] overflow-hidden bg-muted">
        <img
          src={getEducationalCover(
            course.category,
            [course.title, course.subtitle, ...course.skills],
            course.art_key,
          )}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 size-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/10 to-black/25" />
        <div className="absolute inset-x-5 top-5 flex items-start justify-between text-white">
          <span className="eyebrow border border-white/60 bg-black/25 px-2.5 py-2">
            {course.category}
          </span>
          <span className="font-display text-4xl font-semibold tracking-[-0.08em]">
            {String(index + 1).padStart(2, "0")}
          </span>
        </div>
      </div>
      <div className="flex flex-1 flex-col p-6">
        <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
          <span>{course.level}</span>
          <span className="inline-flex items-center gap-1.5">
            <Clock3 className="size-3.5" />
            {formatDuration(course.duration_minutes)}
          </span>
        </div>
        <h3 className="mt-5 text-2xl font-semibold leading-[1.03] tracking-[-0.045em]">
          {course.title}
        </h3>
        <p className="mt-3 line-clamp-2 text-sm leading-relaxed text-muted-foreground">
          {course.subtitle}
        </p>
        <div className="mt-auto flex items-end justify-between gap-4 pt-7">
          <div>
            <p className="text-xs text-muted-foreground">with {course.instructor_name}</p>
            <p className="mt-1 font-display text-xl font-semibold">
              {formatPrice(course.price_cents)}
            </p>
          </div>
          <span className="grid size-11 place-items-center border border-border transition-colors group-hover:border-primary group-hover:bg-primary group-hover:text-primary-foreground">
            <ArrowUpRight className="size-5" />
          </span>
        </div>
      </div>
    </Link>
  );
}

export function CourseMeta({ course }: { course: Course }) {
  return (
    <span className="inline-flex items-center gap-2">
      <Layers3 className="size-4" />
      {course.category} · {course.level}
    </span>
  );
}
