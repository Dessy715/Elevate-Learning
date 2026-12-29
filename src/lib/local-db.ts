import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import * as authSchema from "@/lib/auth-schema";

const DATABASE_URL = process.env["DATABASE_URL"];

if (!DATABASE_URL) {
  throw new Error("DATABASE_URL is not set. Configure your local PostgreSQL connection in .env.");
}

export const sql = postgres(DATABASE_URL, {
  transform: {
    column: {
      from: (str: string) => str,
    },
  },
});

export const db = drizzle(sql, { schema: authSchema });

export type DbRow = Record<string, unknown>;
