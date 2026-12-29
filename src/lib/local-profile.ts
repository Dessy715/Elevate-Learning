import { sql } from "@/lib/local-db";

type AuthUser = {
  id: string;
  email: string;
  name: string;
};

export async function ensureLocalProfile(user: AuthUser): Promise<string> {
  return sql.begin(async (transaction) => {
    await transaction`select pg_advisory_xact_lock(hashtext(${user.id})::bigint)`;

    const profiles = await transaction`
      select id
      from profiles
      where user_id = ${user.id}
      limit 1
    `;

    const profileId =
      profiles[0]?.["id"] ??
      (
        await transaction`
          insert into profiles (display_name, user_id)
          values (${user.name || user.email.split("@")[0] || "Learner"}, ${user.id})
          returning id
        `
      )[0]?.["id"];

    if (typeof profileId !== "string") {
      throw new Error("Could not create the learner profile.");
    }

    await transaction`
      insert into user_roles (user_id, role)
      values (${profileId}, 'learner')
      on conflict (user_id, role) do nothing
    `;

    return profileId;
  });
}
