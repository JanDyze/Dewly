# Dewly — skincare journal

*Your skin changes. Dewly helps you see the journey.*

A mobile-first web app (installable PWA) for building a steady skincare habit and seeing gradual change: a daily
check-in with photos, the concerns you're watching, morning and evening routines, and a shelf of products. It's built
like Might and Manna and **shares their database and logins**: one account opens all three.

- `app/`: Vite + React + TypeScript frontend
- the database: Dewly's migration lives with Might's and Manna's in `../MigraineTracker/supabase/` (one OneDyze stack for every app)
- `assets/logo/`: the butterfly (`dewly-icon.svg`); the concept image is `187aa50d-….png` in this folder

## Try it now (no database needed)

```sh
cd app
npm install
npm run dev          # http://localhost:5182
```

Open http://localhost:5182/?mock for a year of sample data, with drawn portraits standing in for photos.
Nothing is saved in this mode. `?mock=new` starts as a first-time user; `?mock=off` leaves demo mode.

## What's in it

| Screen | What it does | File |
|---|---|---|
| Today | Today's check-in and photo first, then the skin as last recorded, the routine checklist, and recent progress (yesterday vs today, this week vs last) | `app/src/pages/TodayPage.tsx` |
| Check-in | Photos (front, sides, close-up, as chosen in Settings) with a lighting tag, overall feeling, the watched concerns (others one tap away), tags such as cycle, poor sleep or a new product, and a note. Under a minute; saving again the same day updates it | `app/src/pages/CheckInPage.tsx` |
| Journal | Timeline by month, a wall of photos by angle, and trends (30 days, 90 days, a year) with hover values and a table view | `app/src/pages/JournalPage.tsx`, `DayPage.tsx` |
| Compare | Day vs day, week vs week, month vs month, year vs year, or any two picked days; before-and-after slider or side by side; a photo timeline to pick from; and what changed in what was recorded | `app/src/pages/ComparePage.tsx` |
| Care | Morning and evening routines (steps, products, which weekdays, pause, reorder), the last two weeks of completed, partial and missed routines, and the product shelf | `app/src/pages/CarePage.tsx` |
| Product | Name, brand, kind, ingredients, started and stopped dates, observations, how it seems, and **its own icon and tint**; "Since you started" compares the four weeks before with the weeks after | `app/src/pages/ProductPage.tsx` |

The wording follows the brief: consistency over perfection. A flare-up is "a busier stretch", never a failure; today
never counts as a missed routine; and every level is labelled as **recorded by you**. Dewly makes no assessment of its
own and no medical claims. Comparisons say plainly that they are "seen together, not proof", and that light and angle
change how photos look. The comparison maths and wording live in `app/src/lib/skin.ts`, and the routine maths in `app/src/lib/routine.ts`
(tests: `npm test`).

## AI looks, on demand

On a day in the journal, and under "What changed" on Compare, **Look with AI** asks Claude to describe what it sees in
that day's photos, or between the two photos on screen, beside the levels you recorded. It runs only when tapped.
The first tap explains what is sent (those photos and records, to Claude by Anthropic) and asks before sending.

- **Kept apart from your records.** Looks are saved to their own table (`dewly.assessments`) and shown in their own
  lilac card, labelled "AI look · Not medical advice", under "What you recorded". They never change your levels.
- **Observations only.** The prompt rules out diagnoses, condition names, causes, medicines and product advice; it
  says when light or angle limit what can be told, and points to a dermatologist for anything worrying without naming
  what it might be. Answers come back in a fixed JSON shape (structured outputs) and are checked again before saving.
- **Look again / Remove.** A newer look replaces the one shown; any look can be removed.
- **A monthly limit** (30 looks a person by default) keeps the bill in check. A look that fails is not counted.
- **Demo mode** makes a sample look from the recorded levels, marked "Sample", and sends nothing.

How it works: the app calls the `dewly-analyze` Edge Function
(`MigraineTracker/supabase/functions/dewly-analyze/`). The function reads your own photos and records with your login
(so row-level security applies), sends them to Claude (`claude-opus-5-5` at medium effort by default, with the
API's server-side fallback if a safety check declines), and saves the answer with the service role. Only the
function can write looks; you can read and delete your own. The app side is `app/src/lib/ai.ts` and
`app/src/components/AiLookCard.tsx`.

Function secrets (`MigraineTracker/supabase/functions/.env` locally, `npx supabase secrets set` in the cloud):

| Secret | Default | What it does |
|---|---|---|
| `ANTHROPIC_API_KEY` | (required) | The Claude API key |
| `DEWLY_MODEL` | `claude-opus-5-5` | The model that looks |
| `DEWLY_AI_MONTHLY_LIMIT` | `30` | Looks per person per month |
| `DEWLY_AI_UNLIMITED` | (none) | Comma-separated user ids or emails that are counted but never refused |

Deploy it from `MigraineTracker` with `npx supabase functions deploy dewly-analyze`. Locally, `npx supabase functions
serve --env-file supabase/functions/.env`. Its prompt and answer clean-up have Deno tests:
`deno test supabase/functions/dewly-analyze/prompt.test.ts`.

## The logo and icons

- **Animated butterfly** (`app/src/components/Logo.tsx`, `app/src/logo.css`). When the app opens, the butterfly
  flutters in from below with three quick flaps that slow and soften as it settles, then "Dewly" rises letter by
  letter. A flap folds each wing in toward the body and lifts its tip, the way wings look from the front. Elsewhere
  the butterfly floats a little and gives two soft flaps every few seconds; it's also the check-in button in the tab
  bar. With reduced motion, nothing moves.
- **Dewly's own icon set** (`app/src/components/Icon.tsx`, `app/src/icons.css`). Each icon is drawn on a 24px grid
  with rounded strokes and a soft tinted body. The set covers the tabs, every concern (breakouts, redness, oiliness,
  dryness, texture, dark spots), every product kind (pump cleanser, toner, dropper serum, cream jar, SPF tube…) and
  the check-in tags. Each has a small motion that plays when it becomes active: the wings flap, rays turn, a drop
  falls, bubbles rise, the moon rocks, a tick draws itself.
- **Personal product icons**. Each product can wear any of 20 icons in one of six tints (peach, blush, sage, sand,
  sky, lilac). Each tint's ink keeps 3:1 contrast in both light and dark mode. The pick shows on the shelf and next to
  its routine step.
- Home-screen icons and favicons are drawn from the same paths: `npm run icons` (`app/scripts/make-icons.mjs`).

## The database: one stack for every app

Dewly's tables live in their own `dewly` schema in the shared OneDyze Supabase project, beside `might` and `manna`.

- Migrations: `MigraineTracker/supabase/migrations/20261212000000_dewly_schema.sql` and `20261214000000_dewly_ai.sql` (AI looks)
- `MigraineTracker/supabase/config.toml` exposes `dewly` and allows Dewly's dev address (port 5182) for sign-in redirects
- `app/.env.local` points at the same local API and key as Manna

| Table | What it holds |
|---|---|
| `settings` | Skin type, the concerns being watched, which photos each check-in asks for, when setup was finished |
| `checkins` | One per day: overall (1–5), each concern (0–4), tags, note, lighting |
| `photos` | Skin photos by angle, linked to their check-in; files in the private `dewly-photos` bucket under `<user id>/<day>/` |
| `products` | The shelf: name, brand, kind, ingredients, started/stopped, effect, observations, icon and tint |
| `routine_steps` | Morning or evening steps, an optional product, which weekdays, order, paused or not |
| `routine_logs` | A step ticked off on a day |
| `assessments` | AI looks: a day or a comparison, the model, and what it saw. Written only by the `dewly-analyze` function |
| `ai_usage` | AI looks used per person per month, for the monthly limit |

Every row belongs to one user and only they can read or change it (row-level security). Same-owner triggers stop a
row pointing at someone else's check-in, product or step, and photo files must sit in the owner's own folder. The first
sign-in runs `dewly.ensure_defaults()`, which creates a settings row and a gentle starter routine
(cleanse, moisturize, sunscreen; cleanse, treat, moisturize).

`npm run test:db` (in `app/`) checks the migration without Docker: it runs it on an in-process Postgres (PGlite) with
stand-ins for Supabase's auth and storage, then tries the defaults, the constraints and every same-owner and
row-level security rule as two different users, including that only the function can save AI looks and that the
monthly limit holds.

### Local (Might's Docker stack)

```sh
cd MigraineTracker
npx supabase migration up      # adds the dewly schema; Might's and Manna's data stay
npx supabase stop
npx supabase start             # restart so the API serves the new schema
cd ../Dewly/app
npm run dev                    # http://localhost:5182
```

### Cloud (OneDyze)

From `MigraineTracker`, `npx supabase db push` sends Dewly's migration too (it only creates the `dewly` schema and
the `dewly-photos` bucket). Then, in the dashboard:

1. Project Settings → Data API → Exposed schemas: add `dewly` (keep the others).
2. Authentication → URL Configuration: add Dewly's address under Redirect URLs (and as a Google origin if you use Google sign-in).
3. Put the cloud URL and publishable key in `app/.env.production.local` (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`).

## Deploy

The same as Might and Manna: Cloudflare Workers static assets. Run `npx supabase db push` and
`npx supabase functions deploy dewly-analyze` (from `MigraineTracker`, with the secrets above set) before the first deploy, then `cd app && npm run build && npx wrangler deploy`. Or connect the repo in Cloudflare with
root `app`, build command `npm run build`, output `dist`, and the variables `VITE_SUPABASE_URL`,
`VITE_SUPABASE_ANON_KEY` and `NODE_VERSION=22`.

## Checking the screens

With the dev server running, `npm run check` walks every screen in demo mode at phone size (light, dark, first run)
with Chrome or Edge, saves screenshots to `app/e2e-shots/`, and lists any console errors.
