import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Award, CheckCircle2, LoaderCircle, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { verifyCredential } from "@/lib/verification.functions";

export const Route = createFileRoute("/verify/$code")({
  head: () => ({
    meta: [
      { title: "Verify a certificate — Elevate Learning" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: VerifyCertificatePage,
});

function VerifyCertificatePage() {
  const { code } = Route.useParams();
  const { data, error, isLoading } = useQuery({
    queryKey: ["verify-credential", code],
    queryFn: () => verifyCredential({ data: { code } }),
    retry: false,
  });

  return (
    <div className="container-wide grid min-h-[65vh] place-items-center py-16">
      <section className="w-full max-w-2xl border border-border bg-card p-7 md:p-10">
        <p className="eyebrow text-primary">Credential verification</p>
        <h1 className="mt-4 font-display text-4xl font-semibold">Certificate status</h1>
        {isLoading ? (
          <div className="mt-8 flex items-center gap-3 text-muted-foreground">
            <LoaderCircle className="size-5 animate-spin" />
            Checking credential…
          </div>
        ) : error ? (
          <p role="alert" className="mt-6 text-sm text-destructive">
            We couldn’t verify this credential right now. Please try again later.
          </p>
        ) : data?.found ? (
          <div className="mt-8 border-t border-border pt-6">
            <div className="flex items-center gap-3">
              {data.valid ? (
                <CheckCircle2 className="size-7 text-primary" />
              ) : (
                <XCircle className="size-7 text-destructive" />
              )}
              <p className="font-medium">
                {data.valid ? "This certificate is valid." : "This certificate has expired."}
              </p>
            </div>
            <dl className="mt-6 grid gap-5 sm:grid-cols-2">
              <div>
                <dt className="text-xs uppercase tracking-wide text-muted-foreground">Learner</dt>
                <dd className="mt-1 font-medium">{data.learnerName}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wide text-muted-foreground">Course</dt>
                <dd className="mt-1 font-medium">{data.courseTitle}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wide text-muted-foreground">
                  Credential ID
                </dt>
                <dd className="mt-1 font-mono text-sm">{data.credentialId}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wide text-muted-foreground">Issued</dt>
                <dd className="mt-1 font-medium">
                  {new Intl.DateTimeFormat("en", { dateStyle: "long" }).format(
                    new Date(data.issuedAt),
                  )}
                </dd>
              </div>
              {data.expiresAt && (
                <div>
                  <dt className="text-xs uppercase tracking-wide text-muted-foreground">Expires</dt>
                  <dd className="mt-1 font-medium">
                    {new Intl.DateTimeFormat("en", { dateStyle: "long" }).format(
                      new Date(data.expiresAt),
                    )}
                  </dd>
                </div>
              )}
            </dl>
          </div>
        ) : (
          <div className="mt-8 flex items-center gap-3 border-t border-border pt-6">
            <Award className="size-6 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">
              No certificate matches this verification code.
            </p>
          </div>
        )}
        <Button asChild variant="outline" className="mt-8 rounded-none bg-transparent">
          <Link to="/">Back to Elevate Learning</Link>
        </Button>
      </section>
    </div>
  );
}
