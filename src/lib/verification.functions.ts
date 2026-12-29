import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { sql } from "@/lib/local-db";

export const verifyCredential = createServerFn({ method: "GET" })
  .validator((input) => z.object({ code: z.string().min(6).max(40) }).parse(input))
  .handler(async ({ data }) => {
    const certificates = await sql`
      select c.credential_id, c.issued_at, c.expires_at, courses.title as course_title,
             profiles.display_name as learner_name
      from certificates c
      join courses on courses.id = c.course_id
      join profiles on profiles.id = c.user_id
      where c.verification_code = ${data.code.toUpperCase()}
      limit 1
    `;
    const certificate = certificates[0];
    if (!certificate) return { found: false as const };
    const issuedAt =
      certificate["issued_at"] instanceof Date
        ? certificate["issued_at"].toISOString()
        : String(certificate["issued_at"]);
    const expiresAt = certificate["expires_at"]
      ? certificate["expires_at"] instanceof Date
        ? certificate["expires_at"].toISOString()
        : String(certificate["expires_at"])
      : null;
    return {
      found: true as const,
      credentialId: String(certificate["credential_id"]),
      courseTitle: String(certificate["course_title"] ?? "Elevate Learning course"),
      learnerName: String(certificate["learner_name"] ?? "Learner"),
      issuedAt,
      expiresAt,
      valid: !expiresAt || new Date(expiresAt) > new Date(),
    };
  });
