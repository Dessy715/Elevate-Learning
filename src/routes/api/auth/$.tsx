import { createFileRoute } from "@tanstack/react-router";
import { auth } from "@/lib/auth";

function reportAuthError(method: string, error: unknown) {
  const details =
    error instanceof Error ? (error.stack ?? `${error.name}: ${error.message}`) : String(error);
  console.error(`[Auth Handler] ${method} Error: ${details}`);
}

export const Route = createFileRoute("/api/auth/$")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        try {
          console.log("[Auth Handler] GET", request.url);
          return await auth.handler(request);
        } catch (error) {
          reportAuthError("GET", error);
          throw error;
        }
      },
      POST: async ({ request }) => {
        try {
          console.log("[Auth Handler] POST", request.url);
          return await auth.handler(request);
        } catch (error) {
          reportAuthError("POST", error);
          throw error;
        }
      },
      PUT: async ({ request }) => {
        try {
          return await auth.handler(request);
        } catch (error) {
          reportAuthError("PUT", error);
          throw error;
        }
      },
      DELETE: async ({ request }) => {
        try {
          return await auth.handler(request);
        } catch (error) {
          reportAuthError("DELETE", error);
          throw error;
        }
      },
      OPTIONS: async () => {
        return new Response(null, { status: 204 });
      },
    },
  },
});
