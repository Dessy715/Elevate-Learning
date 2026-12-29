import { Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";

export function Brand({ className }: { className?: string }) {
  return (
    <Link to="/" className={cn("group inline-flex items-center gap-3", className)} aria-label="Elevate Learning home">
      <span className="grid size-9 place-items-center bg-primary font-display text-xl font-bold text-primary-foreground transition-transform group-hover:-rotate-6">E/</span>
      <span className="font-display text-lg font-semibold tracking-[-0.04em]">Elevate Learning</span>
    </Link>
  );
}

export function ArrowLink({ children, className }: { children: React.ReactNode; className?: string }) {
  return <span className={cn("inline-flex items-center gap-2", className)}>{children}<ArrowUpRight className="size-4" /></span>;
}
