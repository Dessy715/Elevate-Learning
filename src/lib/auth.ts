import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import nodemailer from "nodemailer";
import { db } from "@/lib/local-db";
import { ensureLocalProfile } from "@/lib/local-profile";
import * as authSchema from "@/lib/auth-schema";

type SmtpConfig = {
  host: string;
  port: number;
  user: string;
  password: string;
  from: string;
};

function getSmtpConfig(): SmtpConfig | null {
  const host = process.env["SMTP_HOST"]?.trim();
  const portValue = process.env["SMTP_PORT"]?.trim() || "587";
  const user = process.env["SMTP_USER"]?.trim();
  const password = process.env["SMTP_PASSWORD"];
  const from = process.env["SMTP_FROM"]?.trim();
  const values = [host, user, password, from];

  if (!values.some(Boolean)) return null;
  if (!host || !user || !password || !from) {
    throw new Error("Set SMTP_HOST, SMTP_USER, SMTP_PASSWORD, and SMTP_FROM together.");
  }

  const port = Number(portValue);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("SMTP_PORT must be a valid TCP port.");
  }

  return { host, port, user, password, from };
}

const smtp = getSmtpConfig();
const mailTransport = smtp
  ? nodemailer.createTransport({
      host: smtp.host,
      port: smtp.port,
      secure: smtp.port === 465,
      auth: { user: smtp.user, pass: smtp.password },
    })
  : null;

export function isOperationalEmailConfigured() {
  return Boolean(smtp && mailTransport);
}

if (process.env["NODE_ENV"] === "production" && !mailTransport) {
  throw new Error("Configure SMTP before starting the production application.");
}

export async function sendOperationalEmail(to: string, subject: string, text: string) {
  if (!smtp || !mailTransport) {
    throw new Error(
      "Email delivery is not configured. Set SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, and SMTP_FROM.",
    );
  }

  await mailTransport.sendMail({
    from: smtp.from,
    to,
    subject,
    text,
  });
}

async function sendAccountEmail(
  to: string,
  subject: string,
  action: string,
  url: string,
): Promise<void> {
  await sendOperationalEmail(
    to,
    subject,
    `${action}\n\n${url}\n\nIf you did not request this, you can ignore this email.`,
  );
}

const BETTER_AUTH_SECRET = process.env["BETTER_AUTH_SECRET"];
if (!BETTER_AUTH_SECRET) {
  throw new Error("BETTER_AUTH_SECRET is required.");
}

const BETTER_AUTH_URL = process.env["BETTER_AUTH_URL"] ?? "http://localhost:3000";

export const auth = betterAuth({
  database: drizzleAdapter(db, { provider: "pg", schema: authSchema }),
  secret: BETTER_AUTH_SECRET,
  baseURL:
    process.env["NODE_ENV"] === "development"
      ? {
          allowedHosts: ["localhost", "127.0.0.1"],
          fallback: BETTER_AUTH_URL,
        }
      : BETTER_AUTH_URL,
  trustedOrigins:
    process.env["NODE_ENV"] === "development"
      ? async (request) => {
          const origin = request?.headers.get("origin");
          return origin && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)
            ? [origin]
            : [];
        }
      : undefined,
  emailAndPassword: {
    enabled: true,
    sendResetPassword: async ({ user, url }) => {
      await sendAccountEmail(
        user.email,
        "Reset your Elevate Learning password",
        "Use this link to reset your password:",
        url,
      );
    },
  },
  emailVerification: {
    sendOnSignUp: Boolean(mailTransport),
    sendVerificationEmail: async ({ user, url }) => {
      await sendAccountEmail(
        user.email,
        "Verify your Elevate Learning email",
        "Use this link to verify your email address:",
        url,
      );
    },
  },
  databaseHooks: {
    user: {
      create: {
        after: async (user) => {
          await ensureLocalProfile({
            id: user.id,
            email: user.email,
            name: user.name,
          });
        },
      },
    },
  },
  ...(process.env["GOOGLE_CLIENT_ID"] && process.env["GOOGLE_CLIENT_SECRET"]
    ? {
        socialProviders: {
          google: {
            clientId: process.env["GOOGLE_CLIENT_ID"],
            clientSecret: process.env["GOOGLE_CLIENT_SECRET"],
          },
        },
      }
    : {}),
});
