import { useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Check, FileText, Minus, Plus } from "lucide-react";
import { toast } from "sonner";
import { createInvoiceRequest } from "@/lib/learner.functions";
import { invoiceRequestSchema } from "@/lib/invoice-validation";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export const Route = createFileRoute("/pricing")({
  head: () => ({
    meta: [
      { title: "Membership & Course Pricing — Elevate Learning" },
      {
        name: "description",
        content: "Choose individual courses, an all-access membership or learning for your team.",
      },
      { property: "og:title", content: "Membership & Course Pricing — Elevate Learning" },
      {
        property: "og:description",
        content: "Flexible ways to learn, from a single course to a team programme.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PricingPage,
});

function PricingPage() {
  const [yearly, setYearly] = useState(false);
  const [previewPlan, setPreviewPlan] = useState<string | null>(null);
  const [seats, setSeats] = useState(5);
  const [company, setCompany] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const { user } = useAuth();

  async function invoiceRequest(event: FormEvent) {
    event.preventDefault();
    if (!user) {
      toast.info("Sign in to save and track your invoice request.");
      return;
    }
    const request = invoiceRequestSchema.safeParse({
      companyName: company,
      workEmail: email,
      seats,
      message,
    });
    if (!request.success) {
      const field = request.error.issues[0]?.path[0];
      toast.error(
        field === "workEmail"
          ? "Enter a valid work email address, such as name@company.com."
          : "Check the company name, seat count and message, then try again.",
      );
      return;
    }

    setPending(true);
    try {
      await createInvoiceRequest({ data: request.data });
    } catch {
      setPending(false);
      toast.error("The request couldn’t be saved. Please try again.");
      return;
    }
    setPending(false);
    setCompany("");
    setEmail("");
    setMessage("");
    toast.success("Invoice request saved.", {
      description: "An administrator can now review it in the workspace.",
    });
  }

  return (
    <>
      <section className="border-b border-border">
        <div className="container-wide py-20 text-center lg:py-28">
          <p className="eyebrow text-primary">Simple ways to keep growing</p>
          <h1 className="display-hero mx-auto mt-7 max-w-6xl">
            INVEST IN
            <br />
            <span className="text-stroke">YOUR RANGE.</span>
          </h1>
          <p className="mx-auto mt-8 max-w-xl text-lg leading-8 text-muted-foreground">
            Take one excellent course or make learning a habit with the full catalogue, live
            sessions and credentials.
          </p>
        </div>
      </section>
      <section className="container-wide py-16 lg:py-24">
        <div className="mb-10 flex justify-center">
          <div className="flex border border-input p-1">
            <button
              onClick={() => setYearly(false)}
              className={`px-5 py-2.5 text-sm ${!yearly ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
            >
              Monthly
            </button>
            <button
              onClick={() => setYearly(true)}
              className={`px-5 py-2.5 text-sm ${yearly ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
            >
              Yearly · save GH₵108
            </button>
          </div>
        </div>
        <div className="grid gap-5 lg:grid-cols-3">
          <Plan
            name="Single course"
            price="From GH₵89"
            description="A focused skill, one clear outcome."
            features={[
              "Lifetime course access",
              "Exercises and assessment",
              "Course certificate",
              "Course discussion",
            ]}
            action="Browse courses"
            href="/courses"
          />
          <Plan
            featured
            name="All-access membership"
            price={yearly ? "GH₵240 / year" : "GH₵29 / month"}
            description="A learning practice with range."
            features={[
              "Every catalogue course",
              "All guided learning paths",
              "Live workshops and Q&A",
              "Certificates and skills transcript",
              "New courses while subscribed",
            ]}
            action={`Preview ${yearly ? "yearly" : "monthly"} checkout`}
            onClick={() => setPreviewPlan(yearly ? "Yearly membership" : "Monthly membership")}
          />
          <Plan
            name="Teams"
            price="GH₵49 / seat / month"
            description="Shared direction for growing teams."
            features={[
              "Team course assignments",
              "Central completion reporting",
              "Role-based administration",
              "Consolidated invoicing",
              "Compliance status tracking",
            ]}
            action="Request an invoice"
            href="#invoice"
          />
        </div>
        <p className="mt-6 text-center text-xs text-muted-foreground">
          Sample pricing for this academy. Membership checkout is a preview until a payment provider
          is connected.
        </p>
      </section>
      <section id="invoice" className="border-y border-border bg-surface">
        <div className="container-wide grid gap-12 py-20 lg:grid-cols-2 lg:py-28">
          <div>
            <FileText className="size-8 text-primary" />
            <p className="eyebrow mt-7 text-primary">Corporate purchases</p>
            <h2 className="display-section mt-5">
              ONE INVOICE.
              <br />A WHOLE TEAM
              <br />
              MOVING FORWARD.
            </h2>
            <p className="mt-7 max-w-md leading-7 text-muted-foreground">
              Tell us how many seats you need. Your request is saved securely for the academy
              administrator to review.
            </p>
            <div className="mt-8 flex items-center gap-4">
              <Button
                variant="outline"
                size="icon"
                className="rounded-none bg-transparent"
                onClick={() => setSeats(Math.max(2, seats - 1))}
                aria-label="Decrease seats"
              >
                <Minus />
              </Button>
              <span className="font-display text-4xl font-semibold">{seats} seats</span>
              <Button
                variant="outline"
                size="icon"
                className="rounded-none bg-transparent"
                onClick={() => setSeats(Math.min(250, seats + 1))}
                aria-label="Increase seats"
              >
                <Plus />
              </Button>
            </div>
          </div>
          <form onSubmit={invoiceRequest} className="border border-border bg-card p-6 md:p-8">
            <h3 className="text-2xl font-semibold tracking-tight">Request a team invoice</h3>
            <div className="mt-7 space-y-5">
              <label className="block text-sm">
                Company name
                <input
                  required
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  className="auth-input mt-2"
                />
              </label>
              <label className="block text-sm">
                Work email
                <input
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="auth-input mt-2"
                />
              </label>
              <label className="block text-sm">
                What does your team need?
                <textarea
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className="auth-input mt-2 min-h-28 resize-y"
                  placeholder="Courses, start date, purchase order details…"
                />
              </label>
            </div>
            <Button disabled={pending} className="mt-6 h-12 w-full rounded-none">
              {user
                ? pending
                  ? "Saving…"
                  : "Save invoice request"
                : "Sign in to request an invoice"}
              <ArrowRight />
            </Button>
          </form>
        </div>
      </section>
      <section className="container-wide py-20">
        <div className="mx-auto max-w-3xl">
          <h2 className="text-center text-4xl font-semibold tracking-tight">
            Good questions, clear answers.
          </h2>
          <div className="mt-10 divide-y divide-border border-y border-border">
            {[
              [
                "Can I buy a course without a membership?",
                "Yes. Every catalogue course is available as a one-time purchase with ongoing access to that course.",
              ],
              [
                "What happens when a credential expires?",
                "Time-sensitive credentials include an expiry and renewal date. Your notification preferences control renewal reminders.",
              ],
              [
                "Do you support coupons?",
                "The checkout preview supports WELCOME20 for 20% off. Live redemption starts when payments are connected.",
              ],
              [
                "Can my team pay by invoice?",
                "Yes. Save a team invoice request above and an administrator can follow up with seat and purchase details.",
              ],
            ].map(([question, answer]) => (
              <details key={question} className="group py-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-5 font-display text-xl font-medium">
                  {question}
                  <Plus className="size-5 shrink-0 transition-transform group-open:rotate-45" />
                </summary>
                <p className="mt-4 max-w-2xl text-sm leading-6 text-muted-foreground">{answer}</p>
              </details>
            ))}
          </div>
        </div>
      </section>
      <Dialog open={Boolean(previewPlan)} onOpenChange={() => setPreviewPlan(null)}>
        <DialogContent className="rounded-none bg-card">
          <DialogHeader>
            <DialogTitle className="font-display text-3xl">Checkout preview</DialogTitle>
            <DialogDescription>
              No payment provider is connected. This screen previews the selected plan; no
              subscription or charge is created.
            </DialogDescription>
          </DialogHeader>
          <div className="border-y border-border py-6">
            <p className="eyebrow text-primary">{previewPlan}</p>
            <p className="mt-3 font-display text-5xl font-semibold">
              {yearly ? "GH₵240" : "GH₵29"}
              <span className="text-base text-muted-foreground">
                {" "}
                / {yearly ? "year" : "month"}
              </span>
            </p>
          </div>
          <ul className="space-y-3 text-sm">
            {["Full course catalogue", "Live sessions and workshops", "Verified credentials"].map(
              (item) => (
                <li key={item} className="flex items-center gap-3">
                  <Check className="size-4 text-primary" />
                  {item}
                </li>
              ),
            )}
          </ul>
          <Button asChild className="h-12 rounded-none">
            <Link to="/auth" search={{ mode: "signup" }}>
              Create an account first
              <ArrowRight />
            </Link>
          </Button>
        </DialogContent>
      </Dialog>
    </>
  );
}

function Plan({
  name,
  price,
  description,
  features,
  action,
  href,
  onClick,
  featured,
}: {
  name: string;
  price: string;
  description: string;
  features: string[];
  action: string;
  href?: string;
  onClick?: () => void;
  featured?: boolean;
}) {
  return (
    <article
      className={`flex flex-col border p-7 md:p-8 ${featured ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card"}`}
    >
      <p className="eyebrow">{name}</p>
      <p className="mt-8 font-display text-5xl font-semibold tracking-[-0.06em]">{price}</p>
      <p className={`mt-4 ${featured ? "text-primary-foreground/75" : "text-muted-foreground"}`}>
        {description}
      </p>
      <ul className="my-8 space-y-4 text-sm">
        {features.map((feature) => (
          <li key={feature} className="flex gap-3">
            <Check className="size-4 shrink-0" />
            {feature}
          </li>
        ))}
      </ul>
      {href ? (
        <Button
          asChild
          variant={featured ? "secondary" : "outline"}
          className="mt-auto h-12 rounded-none"
        >
          <Link to={href}>
            {action}
            <ArrowRight />
          </Link>
        </Button>
      ) : (
        <Button
          onClick={onClick}
          variant={featured ? "secondary" : "outline"}
          className="mt-auto h-12 rounded-none"
        >
          {action}
          <ArrowRight />
        </Button>
      )}
    </article>
  );
}
