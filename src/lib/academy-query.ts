import { queryOptions } from "@tanstack/react-query";
import { getPublicAcademy } from "@/lib/academy.functions";

export const academyQueryOptions = queryOptions({
  queryKey: ["public-academy"],
  queryFn: () => getPublicAcademy(),
  staleTime: 60_000,
});
