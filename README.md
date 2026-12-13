# Dewly — skincare tracker

*Your skincare, kept simple.*

A mobile-first web app (installable PWA) that keeps track of **the skincare products you have**, **what you do in
your routine**, and **progress selfies**. Snap a photo of a product and Dewly reads the label and fills in its name,
brand, kind, size, ingredients and a few printed facts; what the photo doesn't show it can look up online, picture
included. With no routine yet, it can arrange your shelf into one. Nothing more: no skin scores, no advice. It's built like Might and
Manna and **shares their database and logins**: one account opens all three.

Live: https://dewly.chiwiz1022.workers.dev

- `app/`: Vite + React + TypeScript frontend
- the database and the photo function live with Might's and Manna's in `../MigraineTracker/supabase/` (one OneDyze stack)
- `assets/logo/`: the butterfly (`dewly-icon.svg`); the concept image is `187aa50d-….png` in this folder

## Try it now (no database needed)

```sh
cd app
npm install
npm run dev          # http://localhost:5182
```

Open http://localhost:5182/?mock for a sample shelf with drawn product pictures, two months of routine ticks and
three months of drawn selfies. Nothing is saved, and the AI helpers show sample answers without sending anything. `?mock=new`
starts empty; `?mock=off` leaves demo mode.

## What's in it

| Screen | What it does | File |
|---|---|---|
| Today | Today's morning and evening steps to tick off (the current one first), today's selfie, a peek at your shelf; the gear opens Settings | `app/src/pages/TodayPage.tsx` |
| Shelf | Every product with its photo, grouped into in use, not opened yet and finished; filter by kind, search | `app/src/pages/ShelfPage.tsx` |
| Add / edit product | Take or choose a photo and the details fill in (each marked "from photo"); add a photo of the back for the ingredients, or "Look it up online" (fields marked "from web"); opened and finished dates, notes. Without a photo, pick an icon and tint | `app/src/pages/ProductPage.tsx` |
| Routine | Morning and evening steps, each with an optional product and its weekdays; reorder, pause; the last two weeks of ticks. "Build my routine from my shelf" when no step has a product yet | `app/src/pages/RoutinePage.tsx`, `app/src/components/RoutineBuilder.tsx` |
| Progress | Take a selfie (one per day; a retake replaces it), see them by month, and slide between any two | `app/src/pages/ProgressPage.tsx` |
| Settings | Theme, sign out | `app/src/pages/SettingsPage.tsx` |

The butterfly in the middle of the tab bar adds a product.

## The AI helpers

Three tasks, all in the `dewly-analyze` Edge Function, each asked about only when you tap (the first time asks
before sending). Selfies are never sent anywhere but your own private storage.

### Filling in a product from a photo

The app shrinks the photo on the phone, then sends it to the `dewly-analyze` Edge Function
(`MigraineTracker/supabase/functions/dewly-analyze/`). The function asks Claude (`claude-opus-5-5` at low effort by
default) to read the label into a fixed JSON shape (structured outputs): name, brand, kind, size, the ingredient list
exactly as printed, and printed facts such as SPF, actives, period after opening and AM/PM use. Anything not visible
is left empty rather than guessed. The function saves nothing; the form fills only fields you haven't typed in, and
you check it before saving. The first read asks before sending.

- The photo you take becomes the product's picture, stored privately in the `dewly-photos` bucket under
  `<user id>/products/`. Extra photos (the back) only help the read and aren't kept.

### Looking a product up online

"Look it up online" (and automatically after a photo read that couldn't see the ingredients) sends the name, brand
and size. Claude searches the web (web search and web fetch, brand sites first) and hands in the ingredient list,
kind, size, facts, the page it used and a product picture link. Only empty fields you haven't typed in are filled.
When the product has no photo yet, the function fetches the picture itself (`dewly-analyze/image.ts`: https only,
public host names, checked redirects, 8 s timeout, JPEG/PNG/WebP under 5 MB; falls back to the page's `og:image`),
and the app keeps it as the product's photo.

### Building a routine from the shelf

When no routine step has a product and at least two products are in use or unopened, Today and Routine offer to
build one. Claude gets the products (name, brand, kind, notes, the start of the ingredients) and answers in a fixed
shape whose product ids can only be yours: the usual order, sunscreen and vitamin C in the morning, retinoids on two
or three evenings and never with exfoliating acids, exfoliants once or twice a week, masks weekly. You see it first;
"Use this routine" replaces the current steps.

### Limits and code

- One monthly allowance (60 uses a person by default) covers all three; anything that fails or finds nothing isn't counted.
- Client side: `app/src/lib/products.ts`; prompts and clean-up: `dewly-analyze/prompt.ts` (Deno tests:
  `deno test supabase/functions/dewly-analyze/` from `MigraineTracker`).

Function secrets (set once on the OneDyze project, shared with Manna's functions):

| Secret | Default | What it does |
|---|---|---|
| `ANTHROPIC_API_KEY` | (required, already set for Manna) | The Claude API key |
| `DEWLY_MODEL` | `claude-opus-5-5` | The model for all three tasks |
| `DEWLY_AI_MONTHLY_LIMIT` | `60` | AI uses per person per month |
| `DEWLY_AI_UNLIMITED` | (none) | Comma-separated user ids or emails that are counted but never refused |

## The logo and icons

- **Animated butterfly** (`app/src/components/Logo.tsx`, `app/src/logo.css`). When the app opens, the butterfly
  flutters in from below with three quick flaps that slow and soften as it settles, then "Dewly" rises letter by
  letter. A flap folds each wing in toward the body and lifts its tip, the way wings look from the front. Elsewhere
  the butterfly floats a little and gives two soft flaps every few seconds; it's also the add-a-product button in the tab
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

- Migrations: `MigraineTracker/supabase/migrations/20261212000000_dewly_schema.sql`, `20261214000000_dewly_ai.sql`
  (the photo-read limit) and `20261215000000_dewly_product_photos.sql` (product photo and size)
- `MigraineTracker/supabase/config.toml` exposes `dewly` and allows Dewly's dev address (port 5182) for sign-in redirects

| Table | What it holds |
|---|---|
| `products` | The shelf: name, brand, kind, size, photo, ingredients, opened/finished, notes, icon and tint |
| `routine_steps` | Morning or evening steps, an optional product, which weekdays, order, paused or not |
| `routine_logs` | A step ticked off on a day |
| `ai_usage` | AI uses per person per month, for the limit |
| `checkins`, `photos` | A progress selfie is the day's check-in's `front` photo, under `<user id>/<day>/` in `dewly-photos` |
| `settings` | Created on first sign-in by `dewly.ensure_defaults()`, which also adds a starter routine |

The earlier `assessments` table and the check-in score columns are still in the schema, unused by the app.
Every row belongs to one user and only they can read or change it (row-level security); same-owner triggers stop a
step pointing at someone else's product, and photo files must sit in the owner's own folder.

`npm run test:db` (in `app/`) checks the migrations without Docker on an in-process Postgres (PGlite), as two users.

### Local (Might's Docker stack)

```sh
cd MigraineTracker
npx supabase migration up      # adds the dewly schema and its changes; Might's and Manna's data stay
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
