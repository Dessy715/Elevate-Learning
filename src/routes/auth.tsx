import { useState, type FormEvent } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, CheckCircle2, LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/use-auth";
import { authClient } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import { Brand } from "@/components/brand";

type AuthSearch = { mode?: string };

export const Route = createFileRoute("/auth")({
  validateSearch: (search: Record<string, unknown>): AuthSearch =>
    typeof search["mode"] === "string" ? { mode: search["mode"] } : {},
  head: () => ({
    meta: [
      { title: "Sign in or join — Elevate Learning" },
      {
        name: "description",
        content: "Access your courses, live sessions, learning record and credentials.",
      },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const { user, isLoading: authLoading, signIn, signUp, signInWithGoogle } = useAuth();
  const mode = search.mode === "signup" || search.mode === "forgot" ? search.mode : "signin";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [pending, setPending] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [resetSent, setResetSent] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    try {
      if (mode === "forgot") {
        const result = await authClient.requestPasswordReset({
          email,
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (result.error) throw new Error(result.error.message);
        setResetSent(true);
      } else if (mode === "signup") {
        const result = await signUp(email, password, displayName);
        if (result.error) throw new Error(result.error.message);
        if (!result.data?.user) throw new Error("Your account could not be created.");
        await navigate({ to: "/dashboard" });
      } else {
        const result = await signIn(email, password);
        if (result.error) throw new Error(result.error.message);
        if (!result.data?.user) throw new Error("Sign-in failed. Check your email and password.");
        await navigate({ to: "/dashboard" });
      }
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "We couldn’t complete that request. Please try again.",
      );
    } finally {
      setPending(false);
    }
  }

  async function handleGoogleSignIn() {
    setPending(true);
    try {
      await signInWithGoogle();
    } catch (error) {
      console.error("Google sign-in error:", error);
      toast.error(
        error instanceof Error
          ? error.message
          : "We couldn’t complete that request. Please try again.",
      );
    } finally {
      setPending(false);
    }
  }

  if (!authLoading && user)
    return (
      <div className="container-wide grid min-h-[75vh] place-items-center py-16">
        <div className="max-w-lg text-center">
          <CheckCircle2 className="mx-auto size-12 text-primary" />
          <h1 className="mt-6 text-4xl font-semibold tracking-tight">You’re signed in.</h1>
          <p className="mt-4 text-muted-foreground">
            Your courses, sessions and learning record are ready.
          </p>
          <Button asChild className="mt-8 rounded-none">
            <Link to="/dashboard">
              Go to my learning
              <ArrowRight />
            </Link>
          </Button>
        </div>
      </div>
    );

  return (
    <div className="container-wide grid min-h-[calc(100svh-76px)] gap-12 py-12 lg:grid-cols-[0.85fr_1.15fr] lg:py-20">
      <div className="flex flex-col">
        <Link
          to="/"
          className="inline-flex w-fit items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" />
          Back to the academy
        </Link>
        <div className="my-auto max-w-md py-12">
          <p className="eyebrow text-primary">
            {mode === "signup"
              ? "Create your account"
              : mode === "forgot"
                ? "Reset your password"
                : "Welcome back"}
          </p>
          <h1 className="mt-6 font-display text-6xl font-semibold leading-[0.9] tracking-[-0.065em]">
            {mode === "signup" ? (
              <>
                MAKE ROOM
                <br />
                FOR GROWTH.
              </>
            ) : mode === "forgot" ? (
              <>
                LET’S GET
                <br />
                YOU BACK IN.
              </>
            ) : (
              <>
                PICK UP
                <br />
                WHERE YOU
                <br />
                LEFT OFF.
              </>
            )}
          </h1>
          <p className="mt-6 leading-7 text-muted-foreground">
            {mode === "signup"
              ? "One account for your courses, cohort, live sessions, feedback and verified skills record."
              : mode === "forgot"
                ? "Enter your account email and we’ll send a secure reset link."
                : "Your next lesson and every credential you’ve earned are waiting."}
          </p>
        </div>
        <div className="hidden border-l-2 border-primary pl-5 text-sm leading-6 text-muted-foreground lg:block">
          Protected course content. Private learning records. Your data, exportable whenever you
          need it.
        </div>
      </div>
      <div className="flex items-center justify-center lg:justify-end">
        <div className="w-full max-w-md border border-border bg-card p-6 md:p-9">
          {confirmed || resetSent ? (
            <div className="py-8 text-center">
              <span className="mx-auto grid size-14 place-items-center bg-primary text-primary-foreground">
                <CheckCircle2 />
              </span>
              <h2 className="mt-6 text-3xl font-semibold tracking-tight">Check your email.</h2>
              <p className="mt-4 text-sm leading-6 text-muted-foreground">
                {confirmed
                  ? "Click the confirmation link to activate your account, then come back and sign in."
                  : "If an account exists for that address, a password reset link is on its way."}
              </p>
              <Button
                variant="outline"
                className="mt-7 rounded-none bg-transparent"
                onClick={() => {
                  setConfirmed(false);
                  setResetSent(false);
                  navigate({ to: "/auth", search: { mode: "signin" } });
                }}
              >
                Back to sign in
              </Button>
            </div>
          ) : (
            <>
              <Brand className="mb-8" />
              <h2 className="text-2xl font-semibold tracking-tight">
                {mode === "signup"
                  ? "Join Elevate"
                  : mode === "forgot"
                    ? "Forgot password"
                    : "Sign in"}
              </h2>
              <form onSubmit={submit} className="mt-7 space-y-5">
                {mode === "signup" && (
                  <Field label="Display name" id="display-name">
                    <input
                      id="display-name"
                      required
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      autoComplete="name"
                      className="auth-input"
                      placeholder="How you’ll appear in discussions"
                    />
                  </Field>
                )}
                <Field label="Email address" id="email">
                  <input
                    id="email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoComplete="email"
                    className="auth-input"
                    placeholder="you@example.com"
                  />
                </Field>
                {mode !== "forgot" && (
                  <Field label="Password" id="password">
                    <input
                      id="password"
                      type="password"
                      required
                      minLength={8}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      autoComplete={mode === "signup" ? "new-password" : "current-password"}
                      className="auth-input"
                      placeholder="At least 8 characters"
                    />
                  </Field>
                )}
                <Button type="submit" disabled={pending} className="h-12 w-full rounded-none">
                  {pending ? (
                    <LoaderCircle className="animate-spin" />
                  ) : (
                    <>
                      {mode === "signup"
                        ? "Create account"
                        : mode === "forgot"
                          ? "Send reset link"
                          : "Sign in"}
                      <ArrowRight />
                    </>
                  )}
                </Button>
              </form>
              {mode === "signin" && (
                <button
                  onClick={() => navigate({ to: "/auth", search: { mode: "forgot" } })}
                  className="mt-4 text-xs text-muted-foreground underline underline-offset-4"
                >
                  Forgot your password?
                </button>
              )}
              {mode !== "forgot" && (
                <>
                  <div className="my-7 flex items-center gap-4">
                    <span className="h-px flex-1 bg-border" />
                    <span className="text-xs text-muted-foreground">or continue with</span>
                    <span className="h-px flex-1 bg-border" />
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={pending}
                    onClick={handleGoogleSignIn}
                    className="w-full rounded-none bg-transparent"
                  >
                    Continue with Google
                  </Button>
                </>
              )}
              <p className="mt-8 text-center text-sm text-muted-foreground">
                {mode === "signup" ? "Already have an account?" : "New to Elevate?"}{" "}
                <button
                  className="font-semibold text-primary underline underline-offset-4"
                  onClick={() =>
                    navigate({
                      to: "/auth",
                      search: { mode: mode === "signup" ? "signin" : "signup" },
                    })
                  }
                >
                  {mode === "signup" ? "Sign in" : "Create an account"}
                </button>
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function Field({ label, id, children }: { label: string; id: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-sm font-medium">
        {label}
      </label>
      {children}
    </div>
  );
}
