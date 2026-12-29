import { Link } from "@tanstack/react-router";

const links = [
  { to: "/dashboard", label: "Overview" },
  { to: "/courses", label: "Courses" },
  { to: "/paths", label: "Learning paths" },
  { to: "/live", label: "Live sessions" },
] as const;

export function LearnerNav() {
  return <div className="border-b border-border bg-surface"><nav className="container-wide flex gap-1 overflow-x-auto py-3" aria-label="Learner workspace">{links.map((link) => <Link key={link.to} to={link.to} activeProps={{ className: "bg-primary text-primary-foreground" }} className="shrink-0 px-4 py-2.5 text-sm text-muted-foreground transition-colors hover:text-foreground">{link.label}</Link>)}</nav></div>;
}
