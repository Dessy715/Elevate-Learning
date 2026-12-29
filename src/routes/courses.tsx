import { useMemo, useState } from "react";
import { createFileRoute, Outlet, useLocation } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Search, SlidersHorizontal, X } from "lucide-react";
import { academyQueryOptions } from "@/lib/academy-query";
import { CourseCard } from "@/components/course-card";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/courses")({
  loader: ({ context }) => context.queryClient.ensureQueryData(academyQueryOptions),
  head: () => ({ meta: [
    { title: "Course Catalogue — Elevate Learning" },
    { name: "description", content: "Search practical courses by skill, topic, category, level or instructor." },
    { property: "og:title", content: "Course Catalogue — Elevate Learning" },
    { property: "og:description", content: "Find your next practical course by topic, level and learning goals." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: CoursesRoutePage,
});

function CoursesRoutePage() {
  const { pathname } = useLocation();
  return pathname === "/courses" ? <CoursesPage /> : <Outlet />;
}

function CoursesPage() {
  const { data } = useSuspenseQuery(academyQueryOptions);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [level, setLevel] = useState("All levels");
  const [sort, setSort] = useState("featured");
  const categories = ["All", ...Array.from(new Set(data.courses.map((course) => course.category)))];
  const filtered = useMemo(() => {
    const normalized = query.toLowerCase().trim();
    const result = data.courses.filter((course) => {
      const matchesQuery = !normalized || `${course.title} ${course.subtitle} ${course.skills.join(" ")} ${course.instructor_name}`.toLowerCase().includes(normalized);
      return matchesQuery && (category === "All" || course.category === category) && (level === "All levels" || course.level === level);
    });
    return [...result].sort((a, b) => sort === "shortest" ? a.duration_minutes - b.duration_minutes : sort === "price-low" ? a.price_cents - b.price_cents : a.title.localeCompare(b.title));
  }, [data.courses, query, category, level, sort]);
  const hasFilters = query || category !== "All" || level !== "All levels";

  return (
    <>
      <section className="border-b border-border bg-surface">
        <div className="container-wide py-16 lg:py-24"><p className="eyebrow text-primary">Course catalogue · {data.courses.length} courses</p><div className="mt-6 grid gap-8 lg:grid-cols-[1.4fr_0.6fr] lg:items-end"><h1 className="display-section">FIND THE WORK<br />YOU WANT TO DO.</h1><p className="max-w-md text-lg leading-8 text-muted-foreground">Search by skill, topic or instructor. Every course includes practical work and a clear finish line.</p></div></div>
      </section>
      <section className="container-wide py-10 lg:py-16">
        <div className="border border-border bg-card p-4 md:p-5">
          <div className="flex flex-col gap-4 lg:flex-row">
            <label className="flex min-h-13 flex-1 items-center gap-3 border border-input bg-background px-4 focus-within:border-primary"><Search className="size-5 text-muted-foreground" /><span className="sr-only">Search courses</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search a skill, course or instructor…" className="w-full bg-transparent py-3 text-base outline-none placeholder:text-muted-foreground" />{query && <button type="button" onClick={() => setQuery("")} aria-label="Clear search"><X className="size-4" /></button>}</label>
            <div className="flex gap-3"><label className="flex flex-1 items-center gap-2 border border-input px-3"><SlidersHorizontal className="size-4 text-muted-foreground" /><span className="sr-only">Filter by level</span><select value={level} onChange={(event) => setLevel(event.target.value)} className="min-h-12 flex-1 bg-card text-sm outline-none"><option>All levels</option><option>Beginner</option><option>Intermediate</option><option>Advanced</option></select></label><label className="flex flex-1 items-center border border-input px-3"><span className="sr-only">Sort courses</span><select value={sort} onChange={(event) => setSort(event.target.value)} className="min-h-12 flex-1 bg-card text-sm outline-none"><option value="featured">Sort A–Z</option><option value="shortest">Shortest first</option><option value="price-low">Price: low first</option></select></label></div>
          </div>
          <div className="mt-5 flex flex-wrap gap-2" aria-label="Course categories">{categories.map((item) => <button key={item} onClick={() => setCategory(item)} aria-pressed={category === item} className={`border px-4 py-2 text-xs font-semibold transition-colors ${category === item ? "border-primary bg-primary text-primary-foreground" : "border-input text-muted-foreground hover:border-foreground hover:text-foreground"}`}>{item}</button>)}</div>
        </div>
        <div className="mb-6 mt-10 flex items-center justify-between"><p className="text-sm text-muted-foreground" aria-live="polite">Showing <strong className="text-foreground">{filtered.length}</strong> {filtered.length === 1 ? "course" : "courses"}</p>{hasFilters && <Button variant="ghost" size="sm" onClick={() => { setQuery(""); setCategory("All"); setLevel("All levels"); }}>Reset filters<X /></Button>}</div>
        {filtered.length ? <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">{filtered.map((course) => <CourseCard key={course.id} course={course} index={data.courses.indexOf(course)} />)}</div> : <div className="border border-dashed border-input py-24 text-center"><p className="font-display text-4xl font-semibold tracking-tight">No exact match.</p><p className="mx-auto mt-4 max-w-md text-muted-foreground">Try a broader skill, another category or clear the filters to see every course.</p><Button onClick={() => { setQuery(""); setCategory("All"); setLevel("All levels"); }} className="mt-7 rounded-none">Show all courses</Button></div>}
      </section>
    </>
  );
}
