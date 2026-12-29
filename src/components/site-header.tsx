import { useEffect, useState } from "react";
import { Link, useLocation } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, Menu, X } from "lucide-react";
import { Brand } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { getAdminSetupStatus } from "@/lib/admin.functions";
import { cn } from "@/lib/utils";

const links = [
  { to: "/paths", label: "Learning paths" },
  { to: "/courses", label: "Courses" },
  { to: "/live", label: "Live sessions" },
  { to: "/pricing", label: "Pricing" },
] as const;

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const { user, isLoading } = useAuth();
  const location = useLocation();
  const { data: adminStatus, isLoading: isLoadingRoles } = useQuery({
    queryKey: ["admin-setup-status", user?.id],
    enabled: Boolean(user),
    queryFn: () => getAdminSetupStatus(),
  });
  const isAdmin = Boolean(adminStatus?.isAdmin);
  const canSetUpAdmin = Boolean(
    user && !isAdmin && !adminStatus?.hasAdmin && adminStatus?.eligible && !isLoadingRoles,
  );

  useEffect(() => setOpen(false), [location.pathname]);

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur-xl">
      <div className="container-wide flex h-[76px] items-center justify-between gap-6">
        <Brand />
        <nav className="hidden items-center gap-7 lg:flex" aria-label="Main navigation">
          {links.map((link) => (
            <Link
              key={link.to}
              to={link.to}
              className="text-sm text-muted-foreground transition-colors hover:text-foreground"
              activeProps={{ className: "text-primary" }}
            >
              {link.label}
            </Link>
          ))}
          {isAdmin ? (
            <Link
              to="/admin"
              className="text-sm text-muted-foreground transition-colors hover:text-foreground"
              activeProps={{ className: "text-primary" }}
            >
              Admin
            </Link>
          ) : canSetUpAdmin ? (
            <Link
              to="/admin/setup"
              className="text-sm text-muted-foreground transition-colors hover:text-foreground"
              activeProps={{ className: "text-primary" }}
            >
              First admin setup
            </Link>
          ) : null}
        </nav>
        <div className="hidden items-center gap-3 sm:flex">
          {!isLoading && user ? (
            <>
              <Button asChild className="rounded-none px-5">
                <Link to="/dashboard">
                  My learning
                  <ArrowUpRight />
                </Link>
              </Button>
              {isAdmin ? (
                <Button asChild variant="outline" className="rounded-none bg-transparent">
                  <Link to="/admin">Admin</Link>
                </Button>
              ) : canSetUpAdmin ? (
                <Button asChild variant="outline" className="rounded-none bg-transparent">
                  <Link to="/admin/setup">Set up admin</Link>
                </Button>
              ) : null}
            </>
          ) : (
            <>
              <Button asChild variant="ghost">
                <Link to="/admin/login">Admin sign in</Link>
              </Button>
              <Button asChild variant="ghost">
                <Link to="/auth">Sign in</Link>
              </Button>
              <Button asChild className="rounded-none px-5">
                <Link to="/auth" search={{ mode: "signup" }}>
                  Join Elevate
                  <ArrowUpRight />
                </Link>
              </Button>
            </>
          )}
        </div>
        <button
          type="button"
          className="grid size-11 place-items-center border border-border lg:hidden"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          aria-controls="mobile-navigation"
          aria-label={open ? "Close navigation" : "Open navigation"}
        >
          {open ? <X /> : <Menu />}
        </button>
      </div>
      <div
        id="mobile-navigation"
        className={cn(
          "border-t border-border bg-background px-4 py-6 lg:hidden",
          open ? "block" : "hidden",
        )}
      >
        <nav className="container-wide flex flex-col" aria-label="Mobile navigation">
          {links.map((link, index) => (
            <Link
              key={link.to}
              to={link.to}
              className="flex items-center justify-between border-b border-border py-4 font-display text-2xl font-medium tracking-tight"
            >
              <span>{link.label}</span>
              <span className="text-xs text-muted-foreground">0{index + 1}</span>
            </Link>
          ))}
          {isAdmin ? (
            <Link
              to="/admin"
              className="border-b border-border py-4 font-display text-2xl font-medium tracking-tight"
            >
              Academy admin
            </Link>
          ) : canSetUpAdmin ? (
            <Link
              to="/admin/setup"
              className="border-b border-border py-4 font-display text-2xl font-medium tracking-tight"
            >
              First admin setup
            </Link>
          ) : null}
          {!user && (
            <Link
              to="/admin/login"
              className="border-b border-border py-4 font-display text-2xl font-medium tracking-tight"
            >
              Admin sign in
            </Link>
          )}
          <Button asChild className="mt-6 h-12 rounded-none">
            <Link to={user ? "/dashboard" : "/auth"}>
              {user ? "My learning" : "Sign in or join"}
              <ArrowUpRight />
            </Link>
          </Button>
        </nav>
      </div>
    </header>
  );
}
