import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { authClient } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Choose a new password — Elevate Learning" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const [password, setPassword] = useState("");
  const [ready, setReady] = useState(false);
  const [pending, setPending] = useState(false);
  const [token, setToken] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    const resetToken = new URLSearchParams(window.location.search).get("token");
    setToken(resetToken ?? "");
    setReady(Boolean(resetToken));
  }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    try {
      const result = await authClient.resetPassword({ newPassword: password, token });
      if (result.error) throw new Error(result.error.message);
    } catch (error) {
      setPending(false);
      toast.error(error instanceof Error ? error.message : "The password could not be updated.");
      return;
    }
    setPending(false);
    toast.success("Your password has been updated.");
    await navigate({ to: "/dashboard" });
  }

  return (
    <div className="container-wide grid min-h-[70vh] place-items-center py-16">
      <div className="w-full max-w-md border border-border bg-card p-8">
        <p className="eyebrow text-primary">Account recovery</p>
        <h1 className="mt-5 text-4xl font-semibold tracking-tight">Choose a new password.</h1>
        {ready ? (
          <form onSubmit={submit} className="mt-7">
            <label htmlFor="new-password" className="text-sm font-medium">
              New password
            </label>
            <input
              id="new-password"
              type="password"
              minLength={8}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="auth-input mt-2"
              autoComplete="new-password"
            />
            <Button disabled={pending} className="mt-5 h-12 w-full rounded-none">
              {pending ? "Updating…" : "Update password"}
            </Button>
          </form>
        ) : (
          <div className="mt-6">
            <p className="text-sm leading-6 text-muted-foreground">
              This page needs a valid recovery link. Request a new link and open it from your email.
            </p>
            <Button asChild className="mt-6 rounded-none">
              <Link to="/auth" search={{ mode: "forgot" }}>
                Request a reset link
              </Link>
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
