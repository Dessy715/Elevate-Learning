import { queryOptions } from "@tanstack/react-query";
import { authClient } from "@/lib/auth-client";

export const sessionQueryOptions = queryOptions({
  queryKey: ["auth", "session-user"],
  queryFn: async () => {
    const result = await authClient.getSession();
    return result.data?.user ?? null;
  },
  staleTime: 30_000,
});
