![One Forms: describe a form, get one you can share. A product by Studio1.](docs/banner.jpg)

# One Forms

One Forms turns a short description into a form you can share. Start from a template, edit it by hand or with AI, publish it, and collect validated responses in Postgres.

**[Live site](https://forms.studio1hq.com)** · **[User docs](https://forms.studio1hq.com/docs)** · Built by [Studio1](https://www.studio1hq.com)

## Contents

- [Features](#features)
- [Tech stack](#tech-stack)
- [Quick start](#quick-start)
- [Configuration](#configuration)
- [Scripts](#scripts)
- [Project structure](#project-structure)
- [How it works](#how-it-works)
- [Accounts and access](#accounts-and-access)
- [Deployment](#deployment)
- [Troubleshooting](#troubleshooting)

## Features

- **Templates:** more than 130, suggested as you describe the form.
- **AI editing:** ask for a change in plain words.
- **Sections and conditions:** multi-step forms that show only the relevant questions.
- **Closing by itself:** a form can stop on a date, or after a number of responses.
- **Social profiles:** a question for a LinkedIn, X, Instagram or GitHub profile shows the start of the address, takes a username or a pasted link, and stores the full address.
- **File uploads:** a question can take one picture, such as a screenshot. Pictures are shrunk in the browser, shown only to the people of the form, and deleted 40 days after the response. For logos and documents, a question can keep the original file instead.
- **GitHub star checks:** confirm that a respondent has starred your repository, or up to five of them. The "Star on GitHub" buttons can open your own short links, to count clicks.
- **Referral codes:** see which community or partner each registration came from.
- **Responses:** charts, individual answers, a table and CSV export.
- **Slack and Google Sheets:** each new response can go to a channel, a spreadsheet or both.
- **Design and embedding:** themes, banners, and forms inside your own website.
- **Insights:** how many people opened a form, when, and where they came from.
- **Folders and an archive:** sort your forms, and put away the ones that are done.
- **Organizations:** share forms with your team.
- **Emails:** confirmations, new responses, invites and password resets.
- **Blasts:** email everyone who answered a form, or one group of them.
- **Invites:** email people a link to a form from its Share page, at most 50 a week for each account.
- **MCP server:** create and publish forms from a coding agent.

## Tech stack

| Area | Technology |
| --- | --- |
| Framework | Next.js 16, React 19, TypeScript |
| Styling | Tailwind CSS 4, CSS Modules |
| Database | Postgres with Drizzle ORM; embedded PGlite for local development |
| Accounts | [Better Auth](https://better-auth.com) |
| AI | Claude, through the Anthropic SDK |
| Email | [Resend](https://resend.com) |
| Hosting | Cloudflare Workers, through OpenNext |

## Quick start

You need Node.js 22 or later.

```bash
git clone https://github.com/Studio1HQ/forms.git
cd forms
npm install
cp .env.example .env.local
npm run dev:local
```

Open http://localhost:3000/dashboard. You are logged in as a test user, and data is saved in an embedded Postgres database in `.data/`. Log out to see the public pages.

| Command | Login | Database |
| --- | --- | --- |
| `npm run dev:local` | Automatic, as a test user | Always the embedded one |
| `npm run dev` | Any password with an `@studio1hq.com` email | `DATABASE_URL`, or the embedded one if it is empty |

Templates, blank forms and manual editing work without an API key. AI editing needs `ANTHROPIC_API_KEY`.

## Configuration

Settings go in `.env.local`, which must never be committed. [`.env.example`](.env.example) explains each one and links to where you get the keys.

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Postgres connection string. Leave empty locally to use the embedded database. |
| `LOCAL_DATA_DIR` | Another folder for the embedded database. |
| `APP_URL` | Public address of the site. Required in production. |
| `APP_SECRET` | Signs login cookies. Required in production. Changing it logs everyone out. |
| `ANTHROPIC_API_KEY` | AI editing. |
| `ANTHROPIC_WORKSPACE_ID` | Only for an Anthropic key that isn't tied to one workspace. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Google sign-in. |
| `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | GitHub sign-in and verified star checks. |
| `GITHUB_TOKEN` | Raises GitHub's limit from 60 to 5,000 star checks an hour. |
| `TEAM_CODE` | Lets team members sign up with a password. |
| `OPEN_SIGNUP` | Set to `true` to let anyone sign up. |
| `UPLOADS_MAX_MB` | The most space, in MB, that pictures and files people upload with their answers may take together. 200 when not set. |
| `RESEND_API_KEY` | Sends the emails, through [Resend](https://resend.com). Without it none are sent; `npm run dev` prints them in the terminal. |
| `EMAIL_FROM` | The sender, if not `One Forms <forms@studio1hq.com>`. Its domain must be verified in Resend. |
| `GOOGLE_SHEETS_EMAIL`, `GOOGLE_SHEETS_KEY` | The Google service account that adds responses to people's spreadsheets. Without both, Google Sheets isn't offered. |
| `BLASTS_MAX_DAY` | The most blast emails in a day, for all accounts together. 2,000 when not set, and 0 turns them off. Keep it below your Resend plan's limit, which password resets and confirmations need too. |
| `PAY_…_INR`, `PAY_…_USD` | Payment links for the Plans page. |

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev:local` | Starts the app with a test user and the embedded database |
| `npm run dev` | Starts the app with the settings in `.env.local` |
| `npm run build` / `npm start` | Builds and runs the production app |
| `npm test` | Tests validation, form rules, emails and retries |
| `npm run typecheck` / `npm run lint` | Static checks |
| `npm run db:generate` | Writes a migration after a change to `src/db/schema.ts` |
| `npm run db:migrate` | Applies migrations to `DATABASE_URL` |
| `npm run cf:preview` | Runs the Cloudflare Worker locally |
| `npm run cf:deploy` | Builds and deploys to Cloudflare |

## Project structure

```text
src/app/          Pages and API routes
src/components/   Interface components and their styles
src/db/           Database schema and connection
src/lib/          Form rules, templates, accounts, AI and MCP
drizzle/          Database migrations
public/embed.js   Script that puts forms on other websites
scripts/          Cloudflare build script
```

## How it works

### Forms

- Edits save automatically, including on a live form.
- A section starts a new step. If its condition isn't met, all its questions stay hidden.
- A form can close on a date or after a number of responses (`closes` in its document). Nothing runs on a timer, so its status in the database stays "live": ask `statusNow` in `src/lib/form.ts`, or `listedStatus` in `src/lib/forms.ts` in a query. With a limit, responses are saved one after another, so there are never more than it allows.
- The extra choice of a question (`other`) is stored as its words and what was typed, such as `Other: Writers`. Read it with `typedOther`.
- **Design** sets a light or dark theme, a background and a banner. Uploaded banners are cropped in the browser and stored in Postgres. The picture for the form's link (`cover` in `src/lib/design.ts`) is made from the banner in the browser when the banner changes or Design is opened, unless the owner uploads their own. Until then the link shows the banner itself.
- A **File upload** question takes one picture. The browser shrinks it to a JPEG of at most 400 KB and sends it before the response, so the answer is the picture's id. Pictures are stored in Postgres (`uploads`), served only to people who can read the form's responses, and deleted 40 days after the response (`UPLOAD_DAYS` in `src/lib/form.ts`). One that is never sent with a response is deleted after an hour. Nothing runs on a timer: old pictures are cleared whenever someone uploads a new one, and a picture past its date is never served. A form takes at most 500 pictures a day. All pictures together take at most 200 MB (set `UPLOADS_MAX_MB` to change that), so uploads can't fill the database. Of that, the forms one person made get half, and their pictures that were never sent with a response two fifths (a fifth on one form). One network can send 30 pictures an hour to a form and 60 to all forms. Two hours' worth of that, sent close together, still stays below those shares, as long as `UPLOADS_MAX_MB` is 200 or more.
- With **Keep the original file** (`original`) that question takes a file of up to 4 MB and stores it unchanged, for as long as the response. The server goes by what is in the file, not by its name (`src/lib/file-kind.ts`), and a file is never opened as a page of the site: PNG, JPG, WebP and GIF are shown as pictures in Responses, and all files can be downloaded. They take at most half of the space for uploads, and a quarter for the forms one person made (`FILE_SHARES`).

- **Folders and the archive** only change where a form is listed (`src/lib/folders.ts`): an archived form that is live still takes responses. A folder belongs to one person or to one organization, and a form leaves its folder when it goes to or leaves an organization. Everyone who can change a form can move and archive it.

### GitHub star checks

The server checks the respondent's public stars on submit and accepts one response per GitHub account.

- One question can ask for up to five repositories (`reposOf` in `src/lib/form.ts`). The username is typed once, and its list of stars is read once for all of them.
- People type a username or paste a link to their profile, and its public stars are checked, so any public repository works, including one you don't own. They could enter someone else's username. A question with "Ask people to sign in to GitHub" turned on makes them prove the account is theirs; the switch appears when `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` and `APP_SECRET` are set.
- Set `GITHUB_TOKEN`, or star checks fail in production. Without it GitHub allows 60 requests an hour for each address, and Cloudflare shares its addresses between sites, so the allowance is usually used up. A form with a star check then can't be published, and people see "GitHub isn't answering". `/api/health` shows whether the token is set.
- The form checks by itself: when typing pauses, at once for a pasted link, and again when someone told "not starred" comes back to the tab. The Check button is only a fallback.
- A confirmed star is remembered for 10 minutes, so checking and then submitting asks GitHub once. A check that follows "not starred" reads only the 20 newest stars, which is one request.
- Only a person's 1,000 most recent stars are searched.

### Referrals

Create a code for each person or community in a form's Referrals tab, or with "New code" on its Share page. Share its link (`/f/<form>?ref=CODE`), or give out the code to type into a "Referral code" question, which "Let people type a code" on the Referrals tab adds to the form (`withCodeQuestion` in `src/lib/form.ts`). Only the code is read from what a visitor gives (`readCode`), so a full stop or bracket left behind it by a chat app doesn't lose the registration. A typed code wins over the link. The browser remembers the code of the link a form was opened by for 30 days (`src/lib/kept-code.ts`), so someone who comes back by the plain link still counts for it, and the newest link wins. Paused codes stop counting, and past registrations keep their source.

### Sharing and embedding

The **Share** page has the form's link and the code for other websites: a button that opens the form over the page or in a new tab, or the form inside the page, with a script that fits its height or as a plain iframe. The button's text, colour and shape can be set there (`src/lib/embed-code.ts`). Only `/embed/<form>` can be framed by other sites, as set in `next.config.ts`.

### Responses

Responses appear as charts, individual answers and a table, with CSV export. Days are counted in UTC.

### Insights

Every view of a live form is stored in `form_views` and shown on the form's Insights tab: views over time, the newest visits, and totals by source, city, referral link, UTM tag and device.

- The form's page reports the view from the browser (`src/components/view-beacon.tsx`), once per tab every 30 minutes. So link previews and crawlers, which don't run scripts, aren't counted.
- The source is the host of the referring page. `src/lib/sources.ts` gives hosts such as `t.co` their names.
- City, region and country come from Cloudflare, so they are empty in local development and on other hosts.
- No IP address is stored, and no cookie is set.
- The chart is drawn in the viewer's own time zone.

### Overview

`/overview` lists every form someone can open with its status, views, responses and response rate, and adds up referral codes over all of them (`src/lib/overview.ts`). Codes belong to one form each, so those with the same name count as one referrer. Stars are the responses with a confirmed GitHub star, whether or not it is new. Views follow the rule of the Insights tab: only people who can change a form see them.

### Organizations

Create an organization in Settings, then add people by email or invite link. Each person has one of four roles:

| Role | Can do |
| --- | --- |
| Viewer | See the organization's forms and responses, and export them |
| Editor | Also put forms in, change them and publish them |
| Admin | Also add and remove people, set roles, and delete any form or remove it from the organization |
| Owner | Also rename or delete the organization, and choose its owners |

`src/lib/roles.ts` is the one place that says who can do what; pages and API routes ask its `can()`. Whoever made a form can always change and delete it. An invite by email carries the role you pick. The invite link makes people viewers or editors, never more, because a link can be passed on. People who leave take the forms they made with them.

A form's **viewers** (the Share page) are separate: people outside the organization who can only see that one form's responses. The code and the database still call them admins.

### Slack and Google Sheets

A form's Settings has its connections (`src/lib/connections.ts`, stored in `connections`).

- **Slack** (`src/lib/slack.ts`): the owner pastes the Webhook URL of their own Slack app. It is a secret, so only its last characters are ever shown. A form posts at most 200 messages an hour.
- **Google Sheets** (`src/lib/sheets.ts`): the owner shares their spreadsheet with `GOOGLE_SHEETS_EMAIL`, a service account, and pastes its link. One Forms makes a tab of its own there. Responses wait in `sheet_queue` until Google has them, so one that fails is added with the next. If Google saves a row but its answer is lost, that row is there twice.
- To set up the service account: turn on the Google Sheets API in a Google Cloud project, make a service account without roles, add a JSON key to it, and use its `client_email` and `private_key`.

### Blasts

An email to everyone who answered a form, or to one group (`src/lib/blasts.ts`), written on the Responses page. The people are stored first (`blast_people`), and the open page then asks for a few hundred emails at a time, because nothing runs on a timer. A person is marked before their email is sent, so nobody gets it twice, and an unfinished blast has a Continue button. The owner's plan says how many go out in 30 days (`blast` in `src/lib/plans.ts`), and `BLASTS_MAX_DAY` limits all accounts together.

### Emails

`src/lib/email-templates.ts` has the words, `src/lib/email.ts` sends them, and `src/lib/resend.ts` talks to Resend and tries again when it is busy.

| Who gets it | When |
| --- | --- |
| Whoever answers a form | Their response arrives, if the form has an email question. On unless turned off in the form's Settings. |
| People invited to answer a form | Someone pastes their address on the form's Share page. Once for each form, at most 50 people a week for each account and 5 invites a week to each address, and never after they press "Stop these invites". |
| People who answered a form | Someone who can edit the form sends a blast. Never after they press "Stop these messages", which counts for all forms of that owner. |
| Whoever made the form | A response arrives. Off unless turned on in the form's Settings, and at most 20 a day for each form. |
| Team members and viewers | They are invited to an organization, added to one, or made a form's viewer. |
| Account holders | They sign up, reset or change their password, or Studio1 answers their request. |
| Someone who registers interest | Their request arrives. |
| Studio1 (`contact@studio1hq.com`) | Someone registers interest or sends a request. |

- Emails look like the site: its glow with the logo on top, in one of its four colourings. A confirmation takes the theme and banner of its form instead, and emails to the team about a form take its banner.
- The pictures are in `public/email`, made from `assets/email/headers.html`. Inboxes load them from `APP_URL`, so new ones show only once they are deployed.
- A confirmation never repeats the answers. Anyone can type any address into a form, and must not be able to choose what we send there. Each address gets at most 5 an hour, each form 1,000 a day and all the forms of one person 2,000 a day (`MOST_CONFIRMATIONS` in `src/lib/form.ts`).
- The link that confirms an address only counts in a browser that is logged in to that account. Anyone can sign up with someone else's address, so a click by its owner must not confirm a stranger's password. An owner who can't log in resets the password instead.
- Emails go out after the page has its answer and aren't queued, so one that fails three times is lost. Look for "Email not sent" in the logs, or at Emails in Resend.
- Invites are sent while the person waits, so the page can say if one failed.
- Invites don't contain the invite link: people join when they log in with the invited address.

### Coding agents (MCP)

`/api/mcp` is an MCP server (streamable HTTP). Create a key at `/mcp`, which also shows the setup for each agent. Agents can create, read, change and publish forms, and create referral codes. They can't read responses. Set `APP_URL` in production so the links they return are correct.

### Plans and credits

Prices and credits are in `src/lib/plans.ts`. New accounts get 30 credits once. Each AI edit uses one, and a failed request gives it back.

Which Claude model makes an edit is set in `src/lib/ai-models.ts`. Small changes to an existing form go to a cheaper model, and building a form, long briefs and changes to the whole form go to the best one. People on the free plan get the better model for small changes too. If the cheaper model's answer can't be used, the next better one tries. Every edit logs its model and token counts as `AI edit: …`, which is what the real cost per credit is worked out from. Starting a form is free. People in India see prices in rupees first, and anyone can switch to dollars.

A paid plan has an end, and its credits are made new each month: see `settled` in `src/lib/plans.ts` and `src/lib/billing.ts`.

- **Setting a plan:** `setPlan` is the one way an account gets a plan. It gives the plan's full credits, in place of what was left, and sets the plan to end a month or a year later. Paying again for the same plan before it ends adds the time to what was already paid for, and the new credits come when that time starts.
- **Each month of a yearly plan:** the credits go back to the plan's number. Unused ones don't carry over.
- **When the time paid for is over:** the account goes back to Free with no credits, two days later, so a late payment doesn't take the plan away.
- Nothing runs on a timer. An account is brought up to date when its owner opens a page, and a form reads its owner's current plan each time.
- `plan_changes` keeps every change: who it was for, who or what made it, and until when.

No payment provider is connected yet. After someone pays, a Studio1 member sets their plan under Settings → Requests → Accounts. When a provider is added, its webhook calls `setPlan` with `source` set to the provider's name, `until` to the end of the paid period, and `ref` to the event's id, which makes an event that arrives twice count once.

### Not built yet

- Emailing everyone who registered ("Send a blast"), which the app already announces

## Accounts and access

Only people with an `@studio1hq.com` email can sign up and log in. Everyone else sees "Register interest", and members read those requests under Settings. Set `OPEN_SIGNUP=true` to open the site to everyone.

- **Google and GitHub** confirm that the email belongs to the person. On the live site, each button appears only once its keys are set.
- **Passwords** can't confirm that, so signing up with one also needs the team's link: `/signup?invite=<TEAM_CODE>`.

The setup is in `src/lib/auth.ts`. Its tables are `users`, `sessions`, `accounts` and `verifications`.

## Deployment

### Any Next.js host

1. Create a Postgres database, then set `DATABASE_URL`, `APP_URL`, `APP_SECRET` and the other keys you need.
2. Run `npm run db:migrate`.
3. Run `npm run build` and `npm start`.

Rate limits use the `x-forwarded-for` header, so run the app behind a proxy that sets it. On Cloudflare they use `cf-connecting-ip`.

### Cloudflare

The live site is a Worker called `one-forms` on the Studio1 account. Every push to `main` builds and deploys it with Workers Builds. To deploy from your computer instead:

```bash
npx wrangler login   # choose the Studio1 account
npm run cf:deploy
```

**Database**

- The Worker reaches Postgres through Hyperdrive (`one-forms-db`), so it needs no `DATABASE_URL`.
- Keep Hyperdrive query caching off, or people see old data.
- Each request opens its own connection, because a Worker can't reuse one from an earlier request.

**Settings and secrets**

- `APP_URL` and the domain are in `wrangler.json`.
- Add secrets one at a time with `npx wrangler secret put <NAME>`, and list them with `npx wrangler secret list`.
- `.env.local` is never uploaded. `scripts/cf-build.mjs` sets it aside during the build.

**Sign-in apps**

| Provider | App | Redirect URIs |
| --- | --- | --- |
| Google | "One Forms web", in the Google Cloud project "One Forms" | `/api/auth/callback/google` |
| GitHub | "One Forms", on the Studio1HQ account | `/api/github/callback` and `/api/github/callback/login` |

**Local preview**

Before `npm run cf:preview`, set `CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE` to a Postgres address. Then put `APP_URL=http://localhost:8787` and `APP_SECRET` in `.dev.vars`.

## Troubleshooting

| Problem | What to check |
| --- | --- |
| A page doesn't load | Open `/api/health`. It shows whether the database can be reached and whether it needs `npm run db:migrate`. |
| Emails don't arrive | `/api/health` shows whether the key is set. Then search the logs for "Email not sent", and check the domain and quota in Resend. |
| AI editing fails on the live site | In the Cloudflare dashboard, search for "Form edit failed" under Observability. |
| Claude refuses the API key | If the key isn't tied to one workspace, set `ANTHROPIC_WORKSPACE_ID` to the `wrkspc_...` ID from the Claude Console. |
