import { randomUUID } from "node:crypto";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { GOOGLE_CALENDAR_EVENTS_SCOPE } from "@/lib/google-calendar-constants";

const eventResponseSchema = z.object({
  id: z.string().optional(),
  hangoutLink: z.string().optional(),
  conferenceData: z
    .object({
      entryPoints: z
        .array(
          z.object({
            entryPointType: z.string().optional(),
            uri: z.string().optional(),
          }),
        )
        .optional(),
      createRequest: z
        .object({ status: z.object({ statusCode: z.string().optional() }).optional() })
        .optional(),
    })
    .optional(),
});

const googleApiErrorSchema = z.object({
  error: z.object({
    message: z.string().optional(),
    errors: z.array(z.object({ reason: z.string().optional() })).optional(),
  }),
});

type GoogleCalendarEvent = z.infer<typeof eventResponseSchema>;

function requestHeaders(): Headers {
  const request = getRequest();
  if (!request?.headers) throw new Error("Google Calendar requires an authenticated request.");
  return request.headers;
}

function hasCalendarScope(scopes: string[]) {
  return scopes.includes(GOOGLE_CALENDAR_EVENTS_SCOPE);
}

export async function getGoogleCalendarConnectionStatus() {
  const configured = Boolean(
    process.env["GOOGLE_CLIENT_ID"] && process.env["GOOGLE_CLIENT_SECRET"],
  );
  const accounts = await auth.api.listUserAccounts({ headers: requestHeaders() });
  const googleAccount = accounts.find((account) => account.providerId === "google");
  const hasCalendarAccess = Boolean(googleAccount && hasCalendarScope(googleAccount.scopes));

  return {
    configured,
    linked: Boolean(googleAccount),
    hasCalendarAccess,
    connected: configured && hasCalendarAccess,
  };
}

async function getCalendarAccess() {
  const headers = requestHeaders();
  const accounts = await auth.api.listUserAccounts({ headers });
  const googleAccount = accounts.find((account) => account.providerId === "google");
  if (!googleAccount) {
    throw new Error("Connect your Google account before creating a Google Meet session.");
  }
  if (!hasCalendarScope(googleAccount.scopes)) {
    throw new Error("Reconnect Google Calendar and grant permission to manage calendar events.");
  }

  const token = await auth.api.getAccessToken({
    headers,
    body: { accountId: googleAccount.id },
  });
  if (!token.accessToken) {
    throw new Error("Google Calendar did not provide an access token. Reconnect your account.");
  }

  return token.accessToken;
}

async function responseError(response: Response) {
  if (response.status === 401) {
    return "Google Calendar authorization expired. Reconnect your Google account and try again.";
  }

  const fallback = `Google Calendar returned an error (${response.status}).`;
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    return fallback;
  }

  const parsed = googleApiErrorSchema.safeParse(body);
  if (!parsed.success) return fallback;

  const error = parsed.data.error;
  const reasons = error.errors?.map((item) => item.reason).filter(Boolean) ?? [];
  if (reasons.includes("accessNotConfigured") || reasons.includes("serviceDisabled")) {
    return "Google Calendar API is disabled for the Google Cloud project used by this OAuth client. Enable the Google Calendar API in that project, wait a few minutes, and try again.";
  }
  if (reasons.includes("insufficientPermissions")) {
    return "Google denied Calendar event access. Reconnect Google Calendar and approve the Calendar events permission.";
  }
  return error.message ? `${fallback} ${error.message}` : fallback;
}

async function readCalendarEvent(response: Response): Promise<GoogleCalendarEvent> {
  if (!response.ok) throw new Error(await responseError(response));
  const parsed = eventResponseSchema.safeParse(await response.json());
  if (!parsed.success) throw new Error("Google Calendar returned an unexpected event response.");
  return parsed.data;
}

function meetUrl(event: GoogleCalendarEvent) {
  const entryPoint = event.conferenceData?.entryPoints?.find(
    (item) => item.entryPointType === "video" && item.uri?.startsWith("https://meet.google.com/"),
  );
  const url = event.hangoutLink ?? entryPoint?.uri;
  return url?.startsWith("https://meet.google.com/") ? url : null;
}

async function removeCalendarEvent(accessToken: string, eventId: string) {
  const response = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(eventId)}`,
    {
      method: "DELETE",
      headers: { Authorization: `Bearer ${accessToken}` },
    },
  );
  if (!response.ok && response.status !== 404) {
    throw new Error(await responseError(response));
  }
}

export async function createGoogleMeetEvent(input: {
  title: string;
  description: string;
  hostName: string;
  startsAt: string;
  durationMinutes: number;
}) {
  const accessToken = await getCalendarAccess();
  const startsAt = new Date(input.startsAt);
  const endsAt = new Date(startsAt.getTime() + input.durationMinutes * 60_000);
  const response = await fetch(
    "https://www.googleapis.com/calendar/v3/calendars/primary/events?conferenceDataVersion=1",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        summary: input.title,
        description: `${input.description}\n\nHosted by ${input.hostName}`,
        start: { dateTime: startsAt.toISOString() },
        end: { dateTime: endsAt.toISOString() },
        conferenceData: {
          createRequest: {
            requestId: randomUUID(),
            conferenceSolutionKey: { type: "hangoutsMeet" },
          },
        },
      }),
    },
  );
  const createdEvent = await readCalendarEvent(response);
  if (!createdEvent.id) throw new Error("Google Calendar created an event without an event ID.");

  let event = createdEvent;
  let pollFailed = false;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const url = meetUrl(event);
    if (url) return { eventId: createdEvent.id, meetingUrl: url };
    if (event.conferenceData?.createRequest?.status?.statusCode === "failure") break;
    await new Promise((resolve) => setTimeout(resolve, 750));
    try {
      const pollResponse = await fetch(
        `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(createdEvent.id)}?conferenceDataVersion=1`,
        { headers: { Authorization: `Bearer ${accessToken}` } },
      );
      event = await readCalendarEvent(pollResponse);
    } catch {
      pollFailed = true;
      break;
    }
  }

  try {
    await removeCalendarEvent(accessToken, createdEvent.id);
  } catch {
    throw new Error(
      "Google Calendar created an event but did not generate a Meet link. Remove that event from your calendar and try again.",
    );
  }
  if (pollFailed)
    throw new Error("Google Calendar could not confirm the Meet link. Please try again.");
  throw new Error("Google Calendar did not generate a Meet link. Please try again.");
}

export async function updateGoogleMeetEvent(
  eventId: string,
  input: {
    title: string;
    description: string;
    hostName: string;
    startsAt: string;
    durationMinutes: number;
  },
) {
  const accessToken = await getCalendarAccess();
  const startsAt = new Date(input.startsAt);
  const endsAt = new Date(startsAt.getTime() + input.durationMinutes * 60_000);
  const response = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(eventId)}?conferenceDataVersion=1`,
    {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        summary: input.title,
        description: `${input.description}\n\nHosted by ${input.hostName}`,
        start: { dateTime: startsAt.toISOString() },
        end: { dateTime: endsAt.toISOString() },
      }),
    },
  );
  await readCalendarEvent(response);
}

export async function deleteGoogleMeetEvent(eventId: string) {
  const accessToken = await getCalendarAccess();
  await removeCalendarEvent(accessToken, eventId);
}
