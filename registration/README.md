# Workshop registration (Cloudflare Worker + D1)

ZPC's own booking service. No Pretix and no server to maintain: one Cloudflare Worker and one D1 (SQLite) database, both on Cloudflare's free tier at this size.

**What it does**
- Seat limits per session: 20 in the room, online unlimited by default (both adjustable per session).
- Waitlist: when the room is full, people join a waitlist. When someone cancels, the next person moves up automatically.
- Private cancel link for each person. It opens a confirm page, so link previews in chat apps can't cancel by accident.
- Organizer page (`/admin`, password protected): who's coming, access needs (ASL), pay-what-you-can pledges, CSV export, delete. People who moved up from the waitlist are flagged "moved up: tell them" until someone clicks **Told them**.
- Deletes every booking **90 days after its session**, daily, to match the privacy policy.
- Abuse limit: 10 bookings per connection per day, counted with a salted daily hash. **No IP addresses are stored.** Cancel tokens are stored only as hashes.
- Nothing is sent to any third party.

**What it doesn't do (yet)**
- **Send email.** The confirmation and cancel link appear on screen after booking. Organizers send the online link and reminders. Email could be added later with any sending service.
- **Take payments.** Pay-what-you-can is a pledge, shown to organizers.

**Live since 2026-10-01** at **https://zpc-registration.presentofwork-team.workers.dev** (organizer page: `/admin`). It runs on the Cloudflare account `1b12614b…` (team@presentofwork.org). Moved from the old account 2026-12-05; bookings did not carry over. `ZPC_REG_API` in `index.html` points at it. Clear that setting and the booking form goes back to email.

## Organizer login: plan

For now the organizer page (`/admin`) uses one shared password (the `ADMIN_PASSWORD` secret), given only to the people who run bookings. There are no individual accounts.

**When ZPC starts collecting money, move `/admin` behind Cloudflare Access** with a list of allowed emails, so each organizer signs in with a one-time code and anyone can be removed on their own. Change the password at any time with `npx wrangler secret put ADMIN_PASSWORD`.

## Forms before dates exist

`POST /api/interest` takes three kinds of form, with the same spam protection as booking: **seat** (which of the five nights, access needs), **volunteer** (host, teach, interpret, childcare, web, other) and **city** (which of the eight cities, or somewhere else). The same contact counts once per kind. `GET /api/interest` returns the number of seat asks only while it is below `INTEREST_THRESHOLD` (10); at the threshold it returns only `{"reached": true}`. Entries are deleted `INTEREST_RETENTION_DAYS` (180) after they arrive. The organizer page lists them and offers a CSV.

`POST /api/interview` takes a video upload ("Be interviewed") as a multipart form with a contact, optional name and city, which questions were answered, what may be shown (face, name, city), and two required confirmations (18 or older; nothing is published without the person's written yes). The file goes to private storage (R2 bucket `zpc-interviews`, up to `MAX_VIDEO_MB`) and is deleted after `INTERVIEW_RETENTION_DAYS` (365) unless an organizer presses "Approve to keep". Organizers can watch or delete each video from the organizer page.

Before deploying this version: `npx wrangler r2 bucket create zpc-interviews --config wrangler.toml`, then `npx wrangler d1 migrations apply zpc-registration --remote --config wrangler.toml` (adds migration 0004), then `npm run deploy`.

## Files

```
src/index.js                     the Worker (API, cancel pages, organizer page, daily cleanup)
migrations/0001_init.sql         tables
migrations/0002_fall_2026.sql    the five fall sessions (ws-1 … ws-5)
migrations/0003_winter_2027.sql the five winter sessions (ws-w27-1 … ws-w27-5, the `sid` values in zpc-data.js)
test/run.mjs                     20 end-to-end tests against a local Worker + local database
wrangler.toml                    config (allowed sites, retention, cron)
```

## Test locally

```bash
cd registration
npm install
npm test          # 20 tests, local only, never touches Cloudflare
npm run dev       # local Worker at http://localhost:8787 (admin password: see .dev.vars)
```

`.dev.vars` (git-ignored) holds local-only secrets:
```
ADMIN_PASSWORD=local-test-password
RATE_SALT=local-test-salt
```

## Deploy (one time, about 10 minutes)

> **Careful in this folder.** The repo root has its own `wrangler.jsonc` (the website Worker, `zpc-site`), and Wrangler can pick that up instead of this folder's `wrangler.toml`. Always add `-c wrangler.toml` (for example `wrangler secret put ADMIN_PASSWORD -c wrangler.toml`, `wrangler deploy -c wrangler.toml`) and check the Worker name it prints says `zpc-registration`. Running the plain command here once put the admin password on the wrong Worker.


You need a Cloudflare account. If a `CLOUDFLARE_ACCOUNT_ID` from another project is set in your shell (check with `env | grep -i cloudflare`), every command goes to that account instead and fails with "Authentication error [code: 10000]". Export the right one first: `export CLOUDFLARE_ACCOUNT_ID=<your account id>` (run `npx wrangler whoami` to see it). Either run `npx wrangler login`, or create an API token (**My Profile → API Tokens → "Edit Cloudflare Workers"** template, plus **D1 Edit**) and `export CLOUDFLARE_API_TOKEN=…`.

```bash
cd registration
npm install

# 1. Create the database. --location enam keeps it in eastern North America.
npx wrangler d1 create zpc-registration --location enam
#    Copy the database_id it prints into wrangler.toml by hand.
#    Check it with: npx wrangler d1 info zpc-registration

# 2. Create the tables and the fall sessions.
npx wrangler d1 migrations apply zpc-registration --remote

# 3. Secrets. Pick a strong organizer password; RATE_SALT is any long random string.
npx wrangler secret put ADMIN_PASSWORD
npx wrangler secret put RATE_SALT

# 4. Deploy. It prints the address, e.g. https://zpc-registration.<account>.workers.dev
npx wrangler deploy
```

Then:
1. In `index.html`, set `const ZPC_REG_API = "https://zpc-registration.<account>.workers.dev";`, commit, and push. The booking form now saves seats directly and shows seats left.
2. If the site moves to its own domain, add it to `ALLOWED_ORIGINS` in `wrangler.toml` and run `npx wrangler deploy` again.
3. Update `privacy.html`: bookings are now stored in a Cloudflare D1 database (eastern North America), and deleted 90 days after the session.
4. Optional: put the organizer page behind **Cloudflare Access** (Zero Trust → Access → add an application for `/admin*`) for a second lock in front of the password.

## Running it

- **Who's coming:** open `https://<worker>/admin` and log in with any username and the `ADMIN_PASSWORD`.
- **New session:** add a migration, for example `migrations/0003_winter_2027.sql` with `INSERT INTO sessions …`, then run `npx wrangler d1 migrations apply zpc-registration --remote`. Give each workshop in `zpc-data.js` a matching `sid` (the winter series uses `ws-w27-<n>`); without one the site falls back to `ws-<n>`.
- **Change capacity or close a session:**
  `npx wrangler d1 execute zpc-registration --remote --command "UPDATE sessions SET room_capacity = 25 WHERE id = 'ws-3'"`
  Use `SET open = 0` to close a session.
- **Someone moved up from the waitlist:** the organizer page flags them. Tell them, then click **Told them**.

## Cost

Free tier covers it comfortably: Workers allow 100,000 requests a day, and D1 gives 5 GB of storage and millions of row reads a day. A five-workshop series with a few hundred bookings uses a tiny fraction of that.
