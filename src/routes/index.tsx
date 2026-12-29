import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowDownRight, ArrowRight, ArrowUpRight, CalendarDays, Check, Play, Sparkles } from "lucide-react";
import heroImage from "@/assets/academy-hero.png";
import { academyQueryOptions } from "@/lib/academy-query";
import { CourseCard } from "@/components/course-card";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { artColors } from "@/lib/academy-types";

export const Route = createFileRoute("/")({
  loader: ({ context }) => context.queryClient.ensureQueryData(academyQueryOptions),
  head: () => ({
    meta: [
      { title: "Elevate Learning — Skills with direction" },
      { name: "description", content: "Follow guided learning paths, join live workshops and earn credentials that show what you can do." },
      { property: "og:title", content: "Elevate Learning — Skills with direction" },
      { property: "og:description", content: "Guided learning paths, practical courses and live workshops for independent professionals." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HomePage,
});

function HomePage() {
  const { data } = useSuspenseQuery(academyQueryOptions);
  const featuredPath = data.paths.find((path) => path.slug === "beginner-to-product-strategist") ?? data.paths[0];
  const pathCourses = data.pathCourses.filter((item) => item.path_id === featuredPath?.id).sort((a, b) => a.position - b.position).map((item) => data.courses.find((course) => course.id === item.course_id)).filter(Boolean);
  const nextSession = data.sessions[0];

  return (
    <>
      <section className="noise-overlay relative overflow-hidden border-b border-border">
        <div className="container-wide grid min-h-[calc(100svh-76px)] items-center gap-10 py-12 lg:grid-cols-[1.12fr_0.88fr] lg:py-16">
          <div className="relative z-10 enter-up">
            <div className="mb-8 flex items-center gap-3">
              <span className="size-2 bg-primary" />
              <p className="eyebrow text-muted-foreground">Learning for independent minds</p>
            </div>
            <h1 className="display-hero">GO<br /><span className="text-primary">FURTHER.</span><br /><span className="text-stroke">ON PURPOSE.</span></h1>
            <div className="mt-9 flex max-w-xl flex-col gap-7 sm:flex-row sm:items-end">
              <p className="max-w-sm text-base leading-7 text-muted-foreground">Structured learning, sharp instructors and a community that keeps you moving. Build skills you can prove.</p>
              <ArrowDownRight className="hidden size-10 shrink-0 text-primary sm:block" />
            </div>
            <div className="mt-9 flex flex-wrap gap-3">
              <Button asChild size="lg" className="h-13 rounded-none px-7"><Link to="/paths">Explore learning paths<ArrowRight /></Link></Button>
              <Button asChild size="lg" variant="outline" className="h-13 rounded-none border-input bg-transparent px-7"><Link to="/courses">Browse courses</Link></Button>
            </div>
          </div>
          <div className="relative enter-scale lg:translate-x-8">
            <div className="absolute -left-5 -top-5 z-10 bg-accent px-4 py-3 font-display text-sm font-semibold text-accent-foreground md:-left-8">MAKE YOUR NEXT MOVE</div>
            <img src={heroImage} alt="A laptop beside ascending lime steps and an open book" className="aspect-[1.15] w-full object-cover shadow-soft" fetchPriority="high" />
            <div className="absolute -bottom-5 right-5 flex items-center gap-3 bg-primary px-5 py-4 text-primary-foreground md:-right-5">
              <Sparkles className="size-5" />
              <span className="text-sm font-semibold">Learn. Practice. Prove it.</span>
            </div>
          </div>
        </div>
      </section>

      <div className="overflow-hidden border-b border-border bg-primary py-4 text-primary-foreground" aria-hidden="true">
        <div className="ticker flex w-max whitespace-nowrap font-display text-xl font-semibold tracking-tight">
          {[0, 1].map((group) => <div key={group} className="flex">{["GUIDED PATHS", "LIVE WORKSHOPS", "REAL PROJECTS", "VERIFIED CREDENTIALS", "USEFUL FEEDBACK"].map((item) => <span key={item} className="flex items-center"><span className="px-8">{item}</span><span>✳</span></span>)}</div>)}
        </div>
      </div>

      {featuredPath && <section className="container-wide py-24 lg:py-32">
        <div className="grid gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20">
          <div>
            <p className="eyebrow text-primary">Not another course pile</p>
            <h2 className="display-section mt-6">A path,<br />not a maze.</h2>
            <p className="mt-7 max-w-md text-base leading-7 text-muted-foreground">Each track sequences the right courses, practice and feedback. You always know what comes next—and why it matters.</p>
            <Button asChild variant="outline" className="mt-8 rounded-none border-input bg-transparent"><Link to="/paths">See all paths<ArrowUpRight /></Link></Button>
          </div>
          <div className="border border-border bg-card p-6 md:p-9">
            <div className="flex flex-col justify-between gap-5 border-b border-border pb-7 sm:flex-row sm:items-start">
              <div><p className="eyebrow text-muted-foreground">{featuredPath.eyebrow}</p><h3 className="mt-3 max-w-lg text-3xl font-semibold leading-none tracking-[-0.05em]">{featuredPath.title}</h3></div>
              <span className="w-fit bg-primary px-3 py-2 text-xs font-bold text-primary-foreground">{featuredPath.level}</span>
            </div>
            <div className="mt-2">
              {pathCourses.map((course, index) => course && <Link key={course.id} to="/courses/$slug" params={{ slug: course.slug }} className="group grid grid-cols-[3rem_1fr_auto] items-center gap-4 border-b border-border py-5 last:border-0">
                <span className={cn("grid size-11 place-items-center font-display text-lg font-bold text-primary-foreground", artColors[course.art_key])}>{index + 1}</span>
                <div><p className="font-display text-lg font-medium leading-tight tracking-tight">{course.title}</p><p className="mt-1 text-xs text-muted-foreground">{course.skills.slice(0, 2).join(" · ")}</p></div>
                <ArrowUpRight className="size-5 text-muted-foreground transition-transform group-hover:-translate-y-1 group-hover:translate-x-1 group-hover:text-primary" />
              </Link>)}
            </div>
            <div className="mt-6 flex gap-3 bg-secondary p-4 text-sm leading-6 text-secondary-foreground"><Check className="mt-0.5 size-5 shrink-0 text-primary" /><p><strong className="font-semibold">Your finish line:</strong> {featuredPath.outcome}</p></div>
          </div>
        </div>
      </section>}

      <section className="border-y border-border bg-surface py-24 lg:py-32">
        <div className="container-wide">
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end"><div><p className="eyebrow text-primary">Start somewhere excellent</p><h2 className="display-section mt-5">Courses with<br />something to say.</h2></div><Button asChild variant="outline" className="w-fit rounded-none border-input bg-transparent"><Link to="/courses">All {data.courses.length} courses<ArrowRight /></Link></Button></div>
          <div className="mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-3">{data.courses.slice(0, 3).map((course, index) => <CourseCard key={course.id} course={course} index={index} />)}</div>
        </div>
      </section>

      <section className="container-wide grid gap-6 py-24 lg:grid-cols-2 lg:py-32">
        <div className="flex flex-col justify-between bg-accent p-8 text-accent-foreground md:p-12">
          <div><p className="eyebrow">Live, not lonely</p><h2 className="mt-6 font-display text-5xl font-semibold leading-[0.92] tracking-[-0.06em] md:text-7xl">Bring the work.<br />Leave with answers.</h2></div>
          <p className="mt-12 max-w-md leading-7 text-accent-foreground/80">Virtual classes, workshops and open Q&A turn what you’ve learned into what you can do.</p>
        </div>
        {nextSession ? <div className="flex flex-col border border-border bg-card p-8 md:p-12">
          <div className="flex items-center justify-between"><span className="eyebrow text-primary">Next live session</span><CalendarDays className="size-6 text-primary" /></div>
          <div className="my-auto py-12"><p className="text-sm text-muted-foreground">{new Intl.DateTimeFormat("en", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" }).format(new Date(nextSession.starts_at))}</p><h3 className="mt-4 text-4xl font-semibold leading-none tracking-[-0.05em]">{nextSession.title}</h3><p className="mt-5 leading-7 text-muted-foreground">{nextSession.description}</p></div>
          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border pt-6"><span className="text-sm">Hosted by {nextSession.host_name}</span><Button asChild className="rounded-none"><Link to="/live">Reserve a seat<ArrowUpRight /></Link></Button></div>
        </div> : <div className="grid place-items-center border border-border p-12"><Button asChild><Link to="/live">Browse live sessions</Link></Button></div>}
      </section>

      <section className="border-t border-border">
        <div className="container-wide grid lg:grid-cols-[1fr_1.2fr]">
          <div className="border-b border-border py-20 lg:border-b-0 lg:border-r lg:py-28 lg:pr-16"><p className="eyebrow text-primary">Your work, recognised</p><h2 className="display-section mt-6">Finish with<br />more than a<br />feel-good moment.</h2></div>
          <div className="grid sm:grid-cols-2">
            {[["01", "Verified certificates", "A portable record of the courses and assessments you completed."], ["02", "Skills transcript", "Every skill, course and credential collected in one clear record."], ["03", "Badges with meaning", "Milestones for consistency, contribution and finishing a full path."], ["04", "Renewal reminders", "Expiry dates and renewal prompts for time-sensitive credentials."]].map(([number, title, body]) => <div key={number} className="border-b border-border p-8 last:border-b-0 sm:nth-[2]:border-b-0 lg:p-10"><span className="font-display text-sm text-primary">{number}</span><h3 className="mt-8 text-2xl font-semibold tracking-tight">{title}</h3><p className="mt-3 text-sm leading-6 text-muted-foreground">{body}</p></div>)}
          </div>
        </div>
      </section>

      <section className="bg-primary text-primary-foreground">
        <div className="container-wide flex flex-col items-start justify-between gap-10 py-20 lg:flex-row lg:items-end lg:py-28">
          <div><p className="eyebrow">Your next move starts here</p><h2 className="mt-5 font-display text-6xl font-semibold leading-[0.88] tracking-[-0.07em] md:text-8xl">READY WHEN<br />YOU ARE.</h2></div>
          <Button asChild size="lg" variant="secondary" className="h-14 rounded-none px-8"><Link to="/auth" search={{ mode: "signup" }}>Create your free account<ArrowUpRight /></Link></Button>
        </div>
      </section>
    </>
  );
}
