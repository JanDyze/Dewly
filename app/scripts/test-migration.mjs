// Checks Dewly's migration on an in-process Postgres (PGlite) with stand-ins for Supabase's auth and storage:
// AI looks and their monthly limit, defaults, constraints, row-level security and the same-owner triggers, as two users. No Docker needed.
// Run: npm run test:db
import { PGlite } from '@electric-sql/pglite'
import { readFileSync } from 'node:fs'

const db = new PGlite()
const A = '11111111-1111-4111-8111-111111111111'
const B = '22222222-2222-4222-8222-222222222222'
await db.exec(`
  create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
  create schema auth; create schema storage;
  create table auth.users (id uuid primary key);
  insert into auth.users values ('${A}'), ('${B}');
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema auth to authenticated; grant execute on function auth.uid() to authenticated;
  create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (id serial primary key, bucket_id text, name text);
  alter table storage.objects enable row level security;
  create function storage.foldername(name text) returns text[] language sql immutable as $$ select string_to_array(name, '/') $$;
`)
const sql = readFileSync(new URL('../../../MigraineTracker/supabase/migrations/20261212000000_dewly_schema.sql', import.meta.url), 'utf8')
await db.exec(sql)
for (const m of ['20261214000000_dewly_ai.sql', '20261215000000_dewly_product_photos.sql'])
  await db.exec(readFileSync(new URL(`../../../MigraineTracker/supabase/migrations/${m}`, import.meta.url), 'utf8'))
console.log('migrations applied')

let ok = 0, bad = 0
const as = async (user, q, params) => {
  await db.exec(`reset role; select set_config('request.jwt.claim.sub', '${user}', false); set role authenticated;`)
  return db.query(q, params)
}
const expect = async (label, fn, shouldFail = false) => {
  try {
    const r = await fn()
    if (shouldFail) { bad++; console.log('FAIL (should have been refused):', label) } else { ok++; console.log('ok  ', label) }
    return r
  } catch (e) {
    if (shouldFail) { ok++; console.log('ok   refused:', label, '—', e.message.split('\n')[0]) } else { bad++; console.log('FAIL', label, '—', e.message) }
  }
}

await expect('A: ensure_defaults creates settings and a starter routine', async () => {
  await as(A, 'select dewly.ensure_defaults()')
  await as(A, 'select dewly.ensure_defaults()') // safe twice
  const s = await as(A, 'select count(*)::int n from dewly.routine_steps')
  if (s.rows[0].n !== 6) throw new Error(`expected 6 steps, got ${s.rows[0].n}`)
})
await expect('B: ensure_defaults', () => as(B, 'select dewly.ensure_defaults()'))
const ci = await expect('A: check in today', () => as(A, `insert into dewly.checkins (day, overall, acne, tags, note) values ('2026-12-14', 4, 1, '{sleep}', 'calm') returning id`))
const aCheckin = ci.rows[0].id
await expect('A: same day again updates (upsert)', () => as(A, `insert into dewly.checkins (user_id, day, overall) values ('${A}', '2026-12-14', 5) on conflict (user_id, day) do update set overall = excluded.overall`))
await expect('A: a level out of range is refused', () => as(A, `insert into dewly.checkins (day, acne) values ('2026-12-13', 7)`), true)
await expect('A: photo in own folder', () => as(A, `insert into dewly.photos (checkin_id, day, angle, path) values ($1, '2026-12-14', 'front', '${A}/2026-12-14/front-x.jpg')`, [aCheckin]))
await expect('A: photo path in someone else\'s folder is refused', () => as(A, `insert into dewly.photos (checkin_id, day, angle, path) values ($1, '2026-12-14', 'left', '${B}/x.jpg')`, [aCheckin]), true)
await expect('B: photo on A\'s check-in is refused', () => as(B, `insert into dewly.photos (checkin_id, day, angle, path) values ($1, '2026-12-14', 'right', '${B}/x.jpg')`, [aCheckin]), true)
await expect('B: cannot see A\'s check-ins', async () => {
  const r = await as(B, 'select count(*)::int n from dewly.checkins')
  if (r.rows[0].n !== 0) throw new Error('B saw A\'s rows')
})
const pr = await expect('A: add a product with its own icon and tint', () => as(A, `insert into dewly.products (name, category, icon, tone, started_on) values ('Serum', 'serum', 'leaf', 'sage', '2026-12-01') returning id`))
const aProduct = pr.rows[0].id
await expect('A: product photo and size in own folder', () => as(A, `update dewly.products set photo_path = '${A}/products/x.jpg', size = '30 ml' where id = $1`, [aProduct]))
await expect('A: product photo in someone else’s folder is refused', () => as(A, `update dewly.products set photo_path = '${B}/products/x.jpg' where id = $1`, [aProduct]), true)
await expect('A: a badly shaped icon name is refused', () => as(A, `insert into dewly.products (name, icon) values ('X', 'Bad Icon!')`), true)
await expect('A: link a step to own product', () => as(A, `update dewly.routine_steps set product_id = $1 where label = 'Treat'`, [aProduct]))
const bStep = (await as(B, `select id from dewly.routine_steps limit 1`)).rows[0].id
await expect('B: link own step to A\'s product is refused', () => as(B, `update dewly.routine_steps set product_id = $1 where id = $2`, [aProduct, bStep]), true)
const aStep = (await as(A, `select id from dewly.routine_steps where slot = 'am' limit 1`)).rows[0].id
await expect('A: tick a step', () => as(A, `insert into dewly.routine_logs (step_id, day) values ($1, '2026-12-14') on conflict (step_id, day) do nothing`, [aStep]))
await expect('B: tick A\'s step is refused', () => as(B, `insert into dewly.routine_logs (step_id, day) values ($1, '2026-12-14')`, [aStep]), true)
await expect('A: settings angles must be known and non-empty', () => as(A, `update dewly.settings set angles = '{}'`), true)
await expect('A: focus and onboarding saved', () => as(A, `update dewly.settings set focus = '{acne,redness}', angles = '{front,left}', onboarded_at = now()`))
await expect('A: deleting the check-in removes its photos', async () => {
  await as(A, `delete from dewly.checkins where id = $1`, [aCheckin])
  const r = await as(A, 'select count(*)::int n from dewly.photos')
  if (r.rows[0].n !== 0) throw new Error('photos left behind')
})
await expect('anon cannot read checkins', async () => {
  await db.exec(`reset role; set role anon;`)
  await db.query('select * from dewly.checkins')
}, true)
const asService = async (q, params) => {
  await db.exec('reset role; set role service_role;')
  return db.query(q, params)
}
await expect('A: cannot write an AI look themselves', () => as(A, `insert into dewly.assessments (user_id, kind, day, model, result) values ('${A}', 'day', '2026-12-14', 'x', '{}')`), true)
await expect('service: saves an AI look for A', () => asService(`insert into dewly.assessments (user_id, kind, day, model, result) values ('${A}', 'day', '2026-12-14', 'claude-opus-5-5', '{"summary":"Calm"}')`))
await expect('service: a comparison needs its before day, earlier than the after day', () => asService(`insert into dewly.assessments (user_id, kind, day, before_day, model, result) values ('${A}', 'compare', '2026-12-01', '2026-12-14', 'x', '{}')`), true)
await expect('A reads own AI look, B sees none', async () => {
  const a = await as(A, 'select count(*)::int n from dewly.assessments')
  const b = await as(B, 'select count(*)::int n from dewly.assessments')
  if (a.rows[0].n !== 1 || b.rows[0].n !== 0) throw new Error(`A ${a.rows[0].n}, B ${b.rows[0].n}`)
})
await expect('B cannot delete A’s AI look', async () => {
  await as(B, 'delete from dewly.assessments')
  const a = await as(A, 'select count(*)::int n from dewly.assessments')
  if (a.rows[0].n !== 1) throw new Error('deleted')
})
await expect('A deletes own AI look', () => as(A, 'delete from dewly.assessments'))
await expect('A cannot call use_ai', () => as(A, `select dewly.use_ai('${A}', -100, null)`), true)
await expect('use_ai: counts to the cap, then refuses, and refunds', async () => {
  const run = async (u, cap) => (await asService(`select dewly.use_ai('${A}', ${u}, ${cap})`)).rows[0].use_ai
  const got = [await run(1, 2), await run(1, 2), await run(1, 2), await run(-1, 'null'), await run(1, 2), await run(-5, 'null')]
  if (JSON.stringify(got) !== '[1,2,-1,1,2,0]') throw new Error(JSON.stringify(got))
  const seen = await as(A, 'select units from dewly.ai_usage')
  if (seen.rows[0].units !== 0) throw new Error('A cannot read own usage')
})
await db.exec('reset role')
const pol = await db.query(`select count(*)::int n from pg_policies where tablename = 'objects' and policyname like 'Dewly:%'`)
console.log(pol.rows[0].n === 4 ? 'ok   4 storage policies on dewly-photos' : `FAIL storage policies: ${pol.rows[0].n}`)
console.log(`\n${ok} passed, ${bad} failed`)
process.exit(bad ? 1 : 0)
