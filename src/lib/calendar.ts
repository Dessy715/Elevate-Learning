import type { LiveSession } from "@/lib/academy-types";

function icsDate(date: Date) {
  return date
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}/, "");
}

export function sessionCalendarFile(session: LiveSession) {
  const start = new Date(session.starts_at);
  const end = new Date(start.getTime() + session.duration_minutes * 60_000);
  const escape = (value: string) =>
    value.replace(/\\/g, "\\\\").replace(/,/g, "\\,").replace(/;/g, "\\;").replace(/\n/g, "\\n");
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Elevate Learning//Live Sessions//EN",
    "BEGIN:VEVENT",
    `UID:${session.id}@elevate-learning`,
    `DTSTAMP:${icsDate(new Date())}`,
    `DTSTART:${icsDate(start)}`,
    `DTEND:${icsDate(end)}`,
    `SUMMARY:${escape(session.title)}`,
    `DESCRIPTION:${escape(`${session.description}\nHosted by ${session.host_name}`)}`,
    `LOCATION:${escape(session.meeting_url ?? "Elevate Live")}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
}

export function downloadSessionCalendar(session: LiveSession) {
  const blob = new Blob([sessionCalendarFile(session)], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${session.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.ics`;
  anchor.click();
  URL.revokeObjectURL(url);
}
