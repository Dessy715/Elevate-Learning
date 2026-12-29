import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { LoaderCircle, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { bootstrapFirstAdmin, getAdminSetupStatus } from "@/lib/admin.functions";

export const Route = createFileRoute("/_authenticated/admin/setup")({
  head: () => ({
    meta: [
      { title: "First administrator setup — Elevate Learning" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AdminSetupPage,
});

function AdminSetupPage() {
  const { user } = useAuth();
  const [setupError, setSetupError] = useState<string | null>(null);
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data, isLoading, error } = useQuery({
    queryKey: ["admin-setup-status"],
    queryFn: () => getAdminSetupStatus(),
    enabled: Boolean(user),
    retry: false,
  });
  const mutation = useMutation({
    mutationFn: () => bootstrapFirstAdmin(),
    onSuccess: async () => {
      setSetupError(null);
      toast.success("You’re now the academy administrator.");
      await queryClient.invalidateQueries();
      await router.navigate({ to: "/admin" });
    },
    onError: (reason: Error) => {
      const message = reason.message || "First administrator setup failed.";
      setSetupError(message);
      toast.error(message);
    },
  });

  if (isLoading || (!data && !error)) {
    return (
      <div className="container-wide grid min-h-[65vh] place-items-center">
        <LoaderCircle className="size-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="container-wide flex min-h-[70vh] items-center justify-center py-16">
      <section className="w-full max-w-2xl border border-border bg-card p-7 md:p-10">
        <ShieldCheck className="size-9 text-primary" />
        <p className="eyebrow mt-6 text-primary">One-time workspace setup</p>
        <h1 className="mt-4 font-display text-4xl font-semibold tracking-tight md:text-5xl">
          First administrator
        </h1>
        {error ? (
          <div className="mt-5 text-sm leading-6 text-muted-foreground">
            <p>
              We couldn’t verify setup eligibility. Check the server configuration and try again.
            </p>
            <p className="mt-2 break-words text-xs">{error.message}</p>
          </div>
        ) : data?.hasAdmin ? (
          <>
            <p className="mt-5 text-sm leading-6 text-muted-foreground">
              This academy already has an administrator. Sign in with an administrator account to
              open the management workspace.
            </p>
            <Button asChild className="mt-7 rounded-none">
              <Link to="/admin">Open admin workspace</Link>
            </Button>
          </>
        ) : !data?.configured ? (
          <p className="mt-5 text-sm leading-6 text-muted-foreground">
            First-admin setup is disabled. A project owner must set{" "}
            <code className="bg-secondary px-1.5 py-0.5 text-foreground">
              ADMIN_BOOTSTRAP_EMAIL
            </code>{" "}
            in the server environment to the account email that should receive initial administrator
            access.
          </p>
        ) : !data?.eligible ? (
          <p className="mt-5 text-sm leading-6 text-muted-foreground">
            {data?.email
              ? `The signed-in account (${data.email}) does not match the configured first-admin account.`
              : "This account has no email address and cannot set up the first administrator."}{" "}
            Sign in with the account configured in{" "}
            <code className="bg-secondary px-1.5 py-0.5 text-foreground">
              ADMIN_BOOTSTRAP_EMAIL
            </code>
            .
          </p>
        ) : (
          <>
            <p className="mt-5 text-sm leading-6 text-muted-foreground">
              This account ({data.email}) is authorized to create the academy’s first administrator.
              This setup can only be completed once.
            </p>
            {setupError && (
              <p
                role="alert"
                className="mt-5 border border-destructive/40 bg-destructive/5 p-3 text-sm"
              >
                {setupError}
              </p>
            )}
            <Button
              type="button"
              disabled={mutation.isPending}
              onClick={() => {
                setSetupError(null);
                mutation.mutate();
              }}
              className="mt-7 h-12 rounded-none"
            >
              {mutation.isPending ? "Setting up…" : "Create first administrator"}
            </Button>
          </>
        )}
        <div className="mt-7 border-t border-border pt-5">
          <Link to="/dashboard" className="text-sm text-primary underline underline-offset-4">
            Return to learning
          </Link>
        </div>
      </section>
    </div>
  );
}
