import { createMiddleware } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { auth } from "@/lib/auth";
import { ensureLocalProfile } from "@/lib/local-profile";

export const requireLocalAuth = createMiddleware({ type: "function" }).server(async ({ next }) => {
  const request = getRequest();
  if (!request?.headers) {
    throw new Error("Unauthorized: request headers are unavailable.");
  }

  const session = await auth.api.getSession({ headers: request.headers });
  if (!session?.user) {
    throw new Error("Sign in is required.");
  }

  const profileId = await ensureLocalProfile({
    id: session.user.id,
    email: session.user.email,
    name: session.user.name,
  });

  return next({
    context: {
      userId: session.user.id,
      profileId,
      email: session.user.email,
      emailVerified: session.user.emailVerified,
    },
  });
});
