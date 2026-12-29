import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  CalendarDays,
  CalendarPlus,
  Check,
  Clock3,
  Radio,
  Users,
  Video,
} from "lucide-react";
import { toast } from "sonner";
import { academyQueryOptions } from "@/lib/academy-query";
import { downloadSessionCalendar } from "@/lib/calendar";
import {
  cancelLiveSessionRegistration,
  getMyLiveSessionRegistrations,
  registerForLiveSession,
} from "@/lib/learner.functions";
import type { LiveSession } from "@/lib/academy-types";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/live")({
  loader: ({ context }) => context.queryClient.ensureQueryData(academyQueryOptions),
  head: () => ({
    meta: [
      { title: "Live Classes & Workshops — Elevate Learning" },
      {
        name: "description",
        content: "Join practical virtual classes, workshops and instructor Q&A sessions.",
      },
      { property: "og:title", content: "Live Classes & Workshops — Elevate Learning" },
      {
        property: "og:description",
        content: "Bring your work and learn with instructors and peers in real time.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: LivePage,
});

function LivePage() {
  const { data } = useSuspenseQuery(academyQueryOptions);
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { data: registrations = [] } = useQuery({
    queryKey: ["session-registrations", user?.id],
    enabled: Boolean(user),
    queryFn: () => getMyLiveSessionRegistrations(),
  });

  async function register(session: LiveSession) {
    if (!user) {
      toast.info("Sign in to reserve your seat.", {
        action: { label: "Sign in", onClick: () => window.location.assign("/auth") },
      });
      return;
    }
    try {
      await registerForLiveSession({ data: { sessionId: session.id } });
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "We couldn’t reserve your seat. Please try again.",
      );
      return;
    }
    await queryClient.invalidateQueries({ queryKey: ["session-registrations", user.id] });
    toast.success("Your seat is reserved.", {
      description: "Add the session to your calendar so you don’t miss it.",
    });
  }

  async function cancel(sessionId: string) {
    if (!user) return;
    try {
      await cancelLiveSessionRegistration({ data: { sessionId } });
    } catch {
      toast.error("Couldn’t cancel the registration.");
      return;
    }
    await queryClient.invalidateQueries({ queryKey: ["session-registrations", user.id] });
    toast.success("Registration cancelled.");
  }

  return (
    <>
      <section className="border-b border-border bg-accent text-accent-foreground">
        <div className="container-wide grid gap-10 py-20 lg:grid-cols-[1.3fr_0.7fr] lg:items-end lg:py-28">
          <div>
            <p className="eyebrow">Live at Elevate</p>
            <h1 className="display-hero mt-7">
              SHOW UP.
              <br />
              WORK IT OUT.
            </h1>
          </div>
          <p className="max-w-md text-lg leading-8 text-accent-foreground/80">
            Live classes, practical workshops and honest Q&A. Bring the thing you’re stuck on and
            leave with a next step.
          </p>
        </div>
      </section>
      <section className="container-wide py-16 lg:py-24">
        <div className="mb-10 flex items-center justify-between">
          <div>
            <p className="eyebrow text-primary">Upcoming sessions</p>
            <h2 className="mt-4 text-4xl font-semibold tracking-tight">Your seat at the table.</h2>
          </div>
          <Radio className="size-8 text-primary" />
        </div>
        {data.sessions.length ? (
          <div className="space-y-5">
            {data.sessions.map((session, index) => {
              const registration = registrations.find((item) => item.session_id === session.id);
              const registered = Boolean(registration);
              const date = new Date(session.starts_at);
              return (
                <article
                  key={session.id}
                  className="grid border border-border bg-card lg:grid-cols-[180px_1fr_260px]"
                >
                  <div className="flex items-center justify-between border-b border-border p-6 lg:flex-col lg:items-start lg:border-b-0 lg:border-r">
                    <div>
                      <p className="eyebrow text-primary">
                        {new Intl.DateTimeFormat("en", { month: "short", timeZone: "UTC" }).format(
                          date,
                        )}
                      </p>
                      <p className="mt-1 font-display text-7xl font-semibold tracking-[-0.08em]">
                        {new Intl.DateTimeFormat("en", { day: "2-digit", timeZone: "UTC" }).format(
                          date,
                        )}
                      </p>
                    </div>
                    <span className="font-display text-xl text-muted-foreground">0{index + 1}</span>
                  </div>
                  <div className="p-6 md:p-8">
                    <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
                      <span className="bg-secondary px-3 py-1.5 text-secondary-foreground">
                        {session.session_type}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Clock3 className="size-3.5" />
                        {new Intl.DateTimeFormat("en", {
                          hour: "2-digit",
                          minute: "2-digit",
                          timeZone: "UTC",
                          timeZoneName: "short",
                        }).format(date)}{" "}
                        · {session.duration_minutes}m
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Users className="size-3.5" />
                        {session.capacity} seats
                      </span>
                    </div>
                    <h3 className="mt-5 text-3xl font-semibold leading-none tracking-[-0.045em]">
                      {session.title}
                    </h3>
                    <p className="mt-4 max-w-2xl text-sm leading-6 text-muted-foreground">
                      {session.description}
                    </p>
                    <p className="mt-5 text-sm">
                      Hosted by <strong>{session.host_name}</strong> · {session.meeting_provider}
                    </p>
                  </div>
                  <div className="flex flex-col justify-center gap-3 border-t border-border p-6 lg:border-l lg:border-t-0">
                    {registered ? (
                      <>
                        <div className="mb-2 flex items-center gap-2 text-sm text-primary">
                          <Check className="size-4" />
                          Seat reserved
                        </div>
                        {registration?.meeting_url && (
                          <Button asChild className="rounded-none">
                            <a
                              href={registration.meeting_url}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              <Video />
                              Join {registration.meeting_provider}
                            </a>
                          </Button>
                        )}
                        <Button
                          variant="outline"
                          className="rounded-none bg-transparent"
                          onClick={() =>
                            downloadSessionCalendar({
                              ...session,
                              meeting_url: registration?.meeting_url ?? null,
                            })
                          }
                        >
                          <CalendarPlus />
                          Add to calendar
                        </Button>
                        <Button variant="ghost" onClick={() => cancel(session.id)}>
                          Cancel registration
                        </Button>
                      </>
                    ) : (
                      <>
                        <Button className="h-12 rounded-none" onClick={() => register(session)}>
                          {user ? "Reserve my seat" : "Sign in to register"}
                          <ArrowRight />
                        </Button>
                        <Button
                          variant="outline"
                          className="rounded-none bg-transparent"
                          onClick={() => downloadSessionCalendar(session)}
                        >
                          <CalendarPlus />
                          Add to calendar
                        </Button>
                      </>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="border border-dashed border-input py-20 text-center">
            <CalendarDays className="mx-auto size-8 text-primary" />
            <h3 className="mt-5 text-2xl font-semibold">The next programme is being scheduled.</h3>
            <p className="mt-3 text-muted-foreground">
              Check back soon for new workshops and Q&A sessions.
            </p>
          </div>
        )}
      </section>
      <section className="border-t border-border bg-surface">
        <div className="container-wide grid gap-8 py-16 md:grid-cols-3">
          {[
            [Video, "Virtual classes", "Guided instruction with time to try, ask and apply."],
            [
              Users,
              "Small workshops",
              "Working sessions with useful peer and instructor critique.",
            ],
            [
              CalendarDays,
              "Open Q&A",
              "Direct answers to the questions that slow independent work down.",
            ],
          ].map(([Icon, title, body]) => {
            const I = Icon as typeof Video;
            return (
              <div key={title as string}>
                <I className="size-6 text-primary" />
                <h3 className="mt-5 text-2xl font-semibold tracking-tight">{title as string}</h3>
                <p className="mt-3 text-sm leading-6 text-muted-foreground">{body as string}</p>
              </div>
            );
          })}
        </div>
      </section>
    </>
  );
}
