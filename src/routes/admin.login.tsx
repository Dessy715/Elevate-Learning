import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { ArrowRight, LoaderCircle, ShieldCheck } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { getAdminSetupStatus } from "@/lib/admin.functions";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/admin/login")({
  head: () => ({
    meta: [
      { title: "Administrator sign in — Elevate Learning" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AdminLoginPage,
});

function AdminLoginPage() {
  const router = useRouter();
  const { signIn } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setMessage("");

    try {
      const result = await signIn(email, password);
      if (result.error || !result.data?.user) {
        setMessage("Sign-in failed. Check your email and password, and verify your email address.");
        return;
      }

      const setup = await getAdminSetupStatus();
      if (setup.isAdmin) {
        await router.navigate({ to: "/admin" });
        return;
      }

      if (setup.eligible) {
        await router.navigate({ to: "/admin/setup" });
        return;
      }

      setMessage(
        "This account does not have administrator access. First-time setup is only available to the verified email configured for initial admin access.",
      );
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not verify administrator access.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="container-wide grid min-h-[75vh] place-items-center py-16">
      <section className="w-full max-w-lg border border-border bg-card p-7 md:p-10">
        <ShieldCheck className="size-9 text-primary" />
        <p className="eyebrow mt-6 text-primary">Academy workspace</p>
        <h1 className="mt-4 font-display text-4xl font-semibold tracking-tight">
          Administrator sign in
        </h1>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">
          Sign in with your academy account. Admin access is granted by your account role.
        </p>
        <form onSubmit={submit} className="mt-7 space-y-5">
          <label className="block text-sm">
            Email
            <input
              className="auth-input mt-2"
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </label>
          <label className="block text-sm">
            Password
            <input
              className="auth-input mt-2"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </label>
          {message && (
            <p role="alert" className="border border-destructive/40 bg-destructive/5 p-3 text-sm">
              {message}
            </p>
          )}
          <Button disabled={pending} className="h-12 w-full rounded-none">
            {pending ? <LoaderCircle className="animate-spin" /> : "Sign in"}
            {!pending && <ArrowRight />}
          </Button>
        </form>
        <p className="mt-6 border-t border-border pt-5 text-sm text-muted-foreground">
          Need an account first?{" "}
          <Link
            to="/auth"
            search={{ mode: "signup" }}
            className="text-primary underline underline-offset-4"
          >
            Create one
          </Link>
        </p>
      </section>
    </div>
  );
}
