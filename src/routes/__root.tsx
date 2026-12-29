import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  useRouterState,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { type ReactNode } from "react";
import appCss from "../styles.css?url";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { Toaster } from "@/components/ui/sonner";

function NotFoundComponent() {
  return (
    <div className="container-wide flex min-h-[70vh] flex-col justify-center py-20">
      <p className="eyebrow text-primary">404 · Wrong turn</p>
      <h1 className="display-section mt-6 max-w-3xl">This page stepped out.</h1>
      <p className="mt-6 max-w-md text-muted-foreground">The page you’re looking for doesn’t exist or has moved. Your learning is still right where you left it.</p>
      <ButtonHome />
    </div>
  );
}

function ButtonHome() {
  return <Link to="/" className="mt-8 inline-flex w-fit items-center justify-center bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground">Back to Elevate</Link>;
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  return (
    <div className="container-wide flex min-h-[70vh] flex-col justify-center py-20">
      <p className="eyebrow text-primary">Something interrupted the lesson</p>
      <h1 className="display-section mt-6">This page didn’t load.</h1>
      <p className="mt-6 max-w-md text-muted-foreground">Try refreshing the page. If the problem continues, head back home and pick up where you left off.</p>
      <div className="mt-8 flex gap-3">
        <button onClick={() => { void router.invalidate(); reset(); }} className="bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground">Try again</button>
        <a href="/" className="border border-input px-6 py-3 text-sm font-semibold">Go home</a>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Elevate Learning — Learn with direction" },
      { name: "description", content: "Structured courses, live workshops and portable credentials for independent professionals." },
      { name: "author", content: "Elevate Learning" },
      { property: "og:title", content: "Elevate Learning — Learn with direction" },
      { property: "og:description", content: "Structured courses, live workshops and portable credentials for independent professionals." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=Archivo:wght@400;500;600;700&family=Bricolage+Grotesque:opsz,wght@12..96,400;12..96,500;12..96,600;12..96,700&display=swap" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return <html lang="en" className="dark"><head><HeadContent /></head><body>{children}<Scripts /></body></html>;
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  return <QueryClientProvider client={queryClient}><><AppShell /><Toaster /></></QueryClientProvider>;
}

function AppShell() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const immersive = pathname.startsWith("/learn/");
  return (
    <>
      <a href="#main-content" className="fixed left-4 top-3 z-[100] -translate-y-24 bg-primary px-4 py-2 text-primary-foreground focus:translate-y-0">Skip to content</a>
      {!immersive && <SiteHeader />}
      <main id="main-content"><Outlet /></main>
      {!immersive && <SiteFooter />}
    </>
  );
}
