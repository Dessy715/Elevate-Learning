import { useCallback, useEffect, useMemo } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { authClient } from "@/lib/auth-client";
import { sessionQueryOptions } from "@/lib/auth-query";

export type AuthUser = {
  id: string;
  email: string;
  name: string;
  image: string | null;
};

export function useAuth() {
  const session = authClient.useSession();
  const sessionUser = session.data?.user ?? null;
  const queryClient = useQueryClient();
  const user = useMemo<AuthUser | null>(
    () =>
      sessionUser
        ? {
            id: sessionUser.id,
            email: sessionUser.email ?? "",
            name: sessionUser.name ?? "",
            image: sessionUser.image ?? null,
          }
        : null,
    [sessionUser],
  );

  useEffect(() => {
    if (!session.isPending) {
      queryClient.setQueryData(sessionQueryOptions.queryKey, sessionUser);
    }
  }, [queryClient, session.isPending, sessionUser]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      const result = await authClient.signIn.email({ email, password });
      if (result.data?.user) {
        queryClient.setQueryData(sessionQueryOptions.queryKey, result.data.user);
      }
      return result;
    },
    [queryClient],
  );

  const signUp = useCallback(
    async (email: string, password: string, name: string) => {
      const result = await authClient.signUp.email({ email, password, name });
      if (result.data?.user) {
        queryClient.setQueryData(sessionQueryOptions.queryKey, result.data.user);
      }
      return result;
    },
    [queryClient],
  );

  const signInWithGoogle = useCallback(async () => {
    const result = await authClient.signIn.social({
      provider: "google",
      callbackURL: "/dashboard",
    });
    if (result.error) throw new Error(result.error.message);
    return result;
  }, []);

  const signOut = useCallback(async () => {
    const result = await authClient.signOut();
    if (result.error) throw new Error(result.error.message);
    queryClient.clear();
    queryClient.setQueryData(sessionQueryOptions.queryKey, null);
    return result;
  }, [queryClient]);

  return {
    user,
    isLoading: session.isPending,
    signIn,
    signUp,
    signInWithGoogle,
    signOut,
  };
}
