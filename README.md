# Wins

Personal daily and weekly checklists. Requires Node.js 24 or newer. No dependency installation is needed.

## Preview

Run `npm run demo` and open http://127.0.0.1:3000. Set PORT to change the port.
Each tab has its own sample tasks. Refresh to reset them.
Run `npm test` for recurrence, date validation and SQLite snapshot tests.

Day shows tasks for one calendar date. Week shows one checkbox per weekly
task for the Sunday–Saturday period. Select a date to open that day. Dates follow
the browser's local calendar. Tasks lets you add a task or change its inclusive
end date. Leave the end blank for ongoing tasks. A weekly task appears in
each week its date range touches. Log accomplishments directly in One-off
wins below the daily checklist. They are already completed when added, stay
on their selected date, and can be edited or deleted from Day. They are
counted separately from recurring tasks. Deleting a recurring task also
deletes its checkmarks.

## Hosting

Use a single instance behind HTTPS. The production server listens on port
3000. Visitors get an interactive demo that runs entirely in the browser.
Demo edits disappear on refresh or sign-in. The local preview omits sign-in.

Select **Sign in** to access the shared private checklist with username `wins`
and the long random password supplied via `WINS_PASSWORD`. For password
managers, save the HTTPS address of your Wins site as the login URI.
Wins sets a secure, HTTP-only cookie for 30 days. **Sign out** revokes the
current session. Changing `WINS_PASSWORD` invalidates existing sessions.
To keep the cookie when using DuckDuckGo's Fire Button, Fireproof the site.
Use a private window to preview the guest experience while signed in.
The container needs a writable /data volume for UID 1000. WINS_DB defaults to
/data/wins.sqlite in Docker and wins.sqlite when running npm start directly.

## Release to Amber

The main branch workflow tests, builds and publishes
`ghcr.io/spicyfajitas/wins:1.0.<run number>`. The first run targets 1.0.1.
The image contains the server and UI source. Public package visibility makes
that code public even if the Git repository is private. For private images,
configure registry read access for Amber and Renovate before deployment.

The matching manifests live in cookbooks under kubernetes/amber/apps/wins.
Check the initial tag and set WINS_PASSWORD using SOPS before merging those
manifests. Subsequent image bumps go through Renovate. K8up runs
`node --no-warnings /app/backup.js` to stream a consistent SQLite snapshot
to stdout. See kubernetes/amber/amber.md for recovery details.
