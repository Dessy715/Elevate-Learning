# SkillSpring Academy

A learning platform built with React, TanStack Start, Better Auth, and local PostgreSQL.

## Requirements

- Node.js 22.12 or newer
- A local PostgreSQL database with the academy tables and Better Auth tables
- Google OAuth credentials if Google sign-in is enabled

## Local development

1. Install dependencies:

   ```sh
   npm install
   ```

2. Copy `.env.example` to `.env` and configure `DATABASE_URL`,
   `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, and `ADMIN_BOOTSTRAP_EMAIL`.
   Keep database credentials and the Better Auth secret server-only.
   The dev server prefers port 3000 and automatically uses the next free port
   if it is occupied; Better Auth follows the active local dev port.

3. Start the development server:

   ```sh
   npm run dev
   ```

## Administrator access

Create an account through the normal sign-up flow using the configured
`ADMIN_BOOTSTRAP_EMAIL`, then open `/admin/setup` to claim the first-admin role.
For local development, this one-time bootstrap does not require email
verification. Production requires a verified email. After setup, sign in at
`/admin/login` to access `/admin`. Better Auth stores passwords and sessions in
the local PostgreSQL database.

## Google Meet for live sessions

Google Meet links are created through Google Calendar. In Google Cloud, enable
the Google Calendar API and allow the
`https://www.googleapis.com/auth/calendar.events` OAuth scope. Configure
`GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in the server environment and add
the full Google OAuth callback URL to the OAuth client's **Authorized redirect
URIs** (not only Authorized JavaScript origins). Local development can use
port 3000 or fall back to 3001, so add both
`http://localhost:3000/api/auth/callback/google` and
`http://localhost:3001/api/auth/callback/google`. The hostname and port must
match the address used to open the app; if you use `127.0.0.1`, add callback
URIs using that hostname as well.

If event creation is denied, verify that **Google Calendar API** is enabled in
the same Google Cloud project as the OAuth client. If the admin connected
Google before granting Calendar events permission, reconnect and approve the
requested access.

If Google's consent screen says the app is being tested, open **Google Auth
Platform → Audience** in the same Google Cloud project and add the Google
account you're connecting as a **Test user**. Save, then retry the connection
with that exact account. For general access, the app must be moved out of
testing and may need Google's verification for the Calendar scope.

Each administrator connects their own Google account from **Admin → Live
sessions → Connect Google Calendar** and grants Calendar events permission.
New sessions using the **Google Meet** provider create a Calendar event on that
administrator's primary calendar and save the unique Meet link. The join link
is available to registered learners only. Editing a linked session updates its
Google Calendar event; cancelling it removes the event and unpublishes the
session. Only the administrator who connected the calendar can update or cancel
that event.

## Academy administration

The admin workspace includes learning-path sequencing and publication, course
cover selection, live-session reminders and cancellation notices, date-filtered
enrollment and attendance reports with CSV exports, and invoice issue/print,
manual payment tracking, and payment reminders. Lesson editors provide
type-specific fields, a multiple-choice quiz builder, and web links or
downloadable text resources. Cover selection uses the academy’s bundled
educational photos. Course progress is calculated from completed published
lessons; passing quizzes is verified on the server. Certificate-enabled courses
issue one credential when all published lessons are complete, with a public
verification page and downloadable certificate. Prices are displayed in Ghana
cedis; existing numeric prices are retained when switching currency. Invoice
requests use the displayed GH₵49-per-seat-per-month rate; payments are recorded manually and are not
processed by a payment gateway. Session notices and invoice reminders require
SMTP to be configured.

## Database

The application expects the academy tables and Better Auth tables to already
exist in the local PostgreSQL database. The checked-in `drizzle/migrations`
were created for the former hosted setup and must not be applied to a local
database as-is. Do not run `drizzle-kit migrate` against the local database.

Never commit `.env`, database credentials, or the Better Auth secret. Email
verification and password-reset emails use SMTP. Set `SMTP_HOST`, `SMTP_PORT`,
`SMTP_USER`, `SMTP_PASSWORD`, and `SMTP_FROM` together. They are required in
production; local development can omit them, but signup verification and
password-reset emails will not be sent.

## Build and test

```sh
npm run build
npm run start
npm run test
npm run lint
```
Build a digital training academy that has the following features:
Learning experience
Structured learning paths: curated tracks, such as "Beginner to Certified", instead of a loose catalogue.

Course catalogue: search, categories, and filters.

Mixed content: text, video, downloadable resources, and interactive exercises.

Live sessions: virtual classes, workshops, and Q&A.

Quizzes and assessments: knowledge checks, graded assignments, and exams.

Progress tracking: completion bars, resume where you left off, and prerequisites.

Recognition

Certificates and badges: these are the main reason people finish a course. Some academies add expiry and renewal for compliance training.

Skills records: a transcript of everything a learner has completed.

Community and support

Discussion forums and cohorts: learners help each other and stay motivated.

Mentoring and instructor feedback.

Notifications: reminders, new course alerts, and session invites.

Administration

User and role management: learners, instructors, and admins with different permissions.

Course authoring tools: so trainers can add or edit content without a developer.

Enrollment control: assign courses to teams, or open enrollment to everyone.

Reporting and analytics: completion rates, scores, drop-off points, and compliance status.

Business and platform

Payments: one-time purchases, subscriptions, coupons, and invoices for corporate buyers.

Integrations: calendar, video meetings, email, HR systems, and single sign-on.

Security and privacy: protected content, safe handling of personal data, and an audit trail.

Mobile-friendly design and accessibility: the site should work on any device, including for people with disabilities.