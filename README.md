![One Forms: describe a form, get one you can share. A product by Studio1.](docs/banner.jpg)

# One Forms

Describe a form in a prompt, edit it, share the link and collect validated responses in Postgres.

## Run it

Needs Node 22 or later.

```bash
npm install
cp .env.example .env.local   # then add ANTHROPIC_API_KEY
npm run dev
```

With `DATABASE_URL` empty, the app runs an embedded Postgres saved in `.data/`. The hackathon form, blank forms and manual editing work without an API key.

## GitHub star check

Add a "GitHub star check" question and choose a repository. The server checks the respondent's public stars on submit and accepts one response per GitHub account.

- By default people type a username, so they could type someone else's. Set `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` and `APP_SECRET` to require GitHub sign-in instead.
- Set `GITHUB_TOKEN` before a real event. Without it GitHub allows 60 checks an hour.
- A confirmed star is remembered for 10 minutes, so checking and then submitting asks GitHub once.
- Only a person's 1,000 most recent stars are searched.

## Sections and referrals

- A section starts a new step in the published form. If a section has a condition, all its questions are hidden until the condition is met.
- Each form has a Referrals tab. Create a code per community, then share its link (`/f/<form>?ref=CODE`) or give out the code to type into a "Referral code" question. A typed code wins over the link. Paused codes stop counting; past registrations keep their source.
- Edits save automatically, including on a live form.

## Design, embedding and responses

- **Design** in the editor sets a light or dark theme, a background and a banner. Uploaded banners are cropped in the browser and stored in Postgres. The typeface is the same on every form.
- **Share** has the link and the code for other websites: a button that opens the form over the page, or the form inside the page. `public/embed.js` does the work. Only `/embed/<form>` may be framed by other sites; `next.config.ts` sets that.
- **Responses** shows a summary with charts, a table and a CSV export. Days are counted in UTC.
- Emailing everyone who registered ("Send a blast") is announced in the app but not built yet. Its limits per plan are in `src/lib/plans.ts`.

## Go live

1. Create a Postgres database and set `DATABASE_URL`, `APP_URL` and the keys in `.env.example`.
2. Run `npm run db:migrate` with `DATABASE_URL` set.
3. Run `npm run build` and `npm start`, or deploy to a Next.js host.

Rate limits use the `x-forwarded-for` header, so run the app behind a proxy that sets it. On Cloudflare they use `cf-connecting-ip`.

## Deploy to Cloudflare

The site runs as a Worker called `one-forms` on the Studio1 Cloudflare account, at https://forms.studio1hq.com. Every push to `main` builds and deploys it (Workers Builds: `npm run cf:build`, then `npx wrangler deploy`).

To deploy from this computer instead:

```bash
npx wrangler login   # choose the Studio1 account
npm run cf:deploy
```

- The Worker reaches Postgres through Hyperdrive (`one-forms-db`, named in `wrangler.json`), so it needs no `DATABASE_URL`. Query caching is off there. Keep it off, or people see old data.
- Keys are secrets, added one at a time: `npx wrangler secret put GOOGLE_CLIENT_ID`. `APP_SECRET`, `TEAM_CODE` and the Google and GitHub keys are already set. `npx wrangler secret list` shows which.
- AI form writing needs `ANTHROPIC_API_KEY`. If that key isn't tied to one workspace, Claude refuses it until `ANTHROPIC_WORKSPACE_ID` (the `wrkspc_...` ID from the Claude Console) is set as well.
- When AI writing fails, the reason is in the Worker's logs: search for "Form generation failed" under Observability in the Cloudflare dashboard.
- The GitHub keys belong to the OAuth app "One Forms" on the Studio1HQ GitHub account. It lists two redirect URIs: `/api/github/callback` and `/api/github/callback/login`.
- The Google keys belong to the client "One Forms web" in the Google Cloud project "One Forms" (Studio1's Google account). Its redirect URI is `/api/auth/callback/google`, and the app is published, so any Google account can reach the sign-in screen. One Forms itself still only lets Studio1 emails in.
- `APP_URL` and the domain are in `wrangler.json`.
- `.env.local` is never uploaded. `scripts/cf-build.mjs` sets it aside during the build, because the adapter would copy it into the Worker.
- `npm run cf:preview` runs the Worker on this computer. Set `CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE` to a Postgres address first, and put `APP_URL=http://localhost:8787` and `APP_SECRET` in `.dev.vars`.
- Each request opens its own database connection (`src/db/index.ts`): a Worker can't reuse one from an earlier request.

## Commands

| Command | What it does |
| --- | --- |
| `npm test` | Tests validation and form rules |
| `npm run typecheck` / `npm run lint` | Static checks |
| `npm run db:generate` | Writes a migration after changing `src/db/schema.ts` |

## Coding agents (MCP)

`/api/mcp` is an MCP server (streamable HTTP). People create a key at `/mcp`, which also shows the setup for each agent. Agents can create, read, change and publish forms and create referral codes. They can't read responses. Set `APP_URL` in production so the links they return are correct.

## Who can get in

Only people with an `@studio1hq.com` email can sign up and log in. Everyone else sees "Register interest", and members read those requests under Settings.

Google and GitHub check that the email is really theirs. A password can't show that, so signing up with one also needs the team's link, `/signup?invite=<TEAM_CODE>`. Set `OPEN_SIGNUP=true` to open the site to everyone.

While developing, any password gets in with an `@studio1hq.com` email.

## Accounts

[Better Auth](https://better-auth.com) handles accounts, on the same Drizzle connection and Postgres database as everything else. The setup is in `src/lib/auth.ts`, and its tables are `users`, `sessions`, `accounts` and `verifications`. Set `APP_SECRET` in production: it signs the login cookies, and changing it logs everyone out.

There is no password reset by email yet, because no email service is connected.

## Google and GitHub sign-in

Create an app at each provider and put its keys in `.env.local`. `.env.example` has the links and callback addresses. A button only appears on the live site once its keys are set.

## If something doesn't load

Open `/api/health`. It says whether the database can be reached and whether it needs `npm run db:migrate`.

## Plans and credits

Prices and credits are in `src/lib/plans.ts`. New accounts get 30 credits once. Each AI request uses one, and a failed request gives it back.

Prices are in rupees and dollars. People in India see rupees first, and anyone can switch.

Put your payment links in the `PAY_…_INR` and `PAY_…_USD` variables. Payments don't change accounts by themselves yet, and monthly credits aren't added automatically. After someone pays, and again each month:

```sql
update users set plan = 'starter', credits = credits + 175 where email = 'person@example.com';
```
