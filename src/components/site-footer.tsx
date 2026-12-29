import { Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { Brand } from "@/components/brand";

export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-surface">
      <div className="container-wide grid gap-12 py-14 md:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr] lg:py-20">
        <div>
          <Brand />
          <p className="mt-6 max-w-sm text-sm leading-7 text-muted-foreground">Learn with direction. Practice with purpose. Leave with skills and credentials you can use.</p>
          <Link to="/courses" className="mt-8 inline-flex items-center gap-2 border-b border-primary pb-1 text-sm text-primary">Find your next course<ArrowUpRight className="size-4" /></Link>
        </div>
        <FooterColumn title="Learn" links={[["Learning paths", "/paths"], ["Course catalogue", "/courses"], ["Live sessions", "/live"], ["My dashboard", "/dashboard"]]} />
        <FooterColumn title="Elevate" links={[["Learning paths", "/paths"], ["Membership", "/pricing"], ["Sign in", "/auth"], ["Course catalogue", "/courses"]]} />
        <div>
          <p className="eyebrow text-muted-foreground">A note in your inbox</p>
          <p className="mt-4 text-sm leading-6 text-muted-foreground">Monthly workshops, thoughtful learning guides and new courses. No noise.</p>
          <form className="mt-5 flex" onSubmit={(event) => event.preventDefault()}>
            <label htmlFor="footer-email" className="sr-only">Email address</label>
            <input id="footer-email" type="email" required placeholder="you@example.com" className="min-w-0 flex-1 border border-input bg-background px-3 py-3 text-sm outline-none placeholder:text-muted-foreground focus:border-primary" />
            <button className="grid w-12 place-items-center bg-primary text-primary-foreground" aria-label="Subscribe"><ArrowUpRight /></button>
          </form>
          <p className="mt-3 text-xs text-muted-foreground">Demo form — connect your email provider to activate subscriptions.</p>
        </div>
      </div>
      <div className="container-wide flex flex-col gap-3 border-t border-border py-6 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
        <p>© 2026 Elevate Learning. Built for curious minds.</p>
        <div className="flex gap-5"><Link to="/courses" className="hover:text-foreground">Courses</Link><Link to="/pricing" className="hover:text-foreground">Pricing</Link><Link to="/auth" className="hover:text-foreground">Sign in</Link></div>
      </div>
    </footer>
  );
}

function FooterColumn({ title, links }: { title: string; links: [string, string][] }) {
  return <div><p className="eyebrow text-muted-foreground">{title}</p><ul className="mt-5 space-y-3">{links.map(([label, to]) => <li key={label}><Link to={to} className="text-sm text-muted-foreground transition-colors hover:text-primary">{label}</Link></li>)}</ul></div>;
}
