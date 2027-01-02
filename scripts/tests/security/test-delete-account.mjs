// 0024 على Postgres وهمي (PGlite): npm i --no-save @electric-sql/pglite@0.6.3 && node scripts/tests/security/test-delete-account.mjs
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { readFileSync, readdirSync } from "fs";

const db = await PGlite.create({ extensions: { pgcrypto } });
await db.exec(`
  create role anon; create role authenticated; create role service_role;
  create schema auth; create schema extensions; create extension pgcrypto schema extensions;
  create table auth.users(id uuid primary key, aud text, role text, email text, raw_user_meta_data jsonb default '{}');
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema auth, public, extensions to anon, authenticated;
  create schema storage;
  create table storage.buckets(id text primary key, name text, public boolean, file_size_limit bigint);
  create table storage.objects(bucket_id text, name text);
  create function storage.foldername(name text) returns text[] language sql immutable as $$ select string_to_array(name, '/') $$;
  alter default privileges in schema public grant all on tables to authenticated;`);
for (const f of readdirSync("supabase/migrations").sort()) {
  try { await db.exec(readFileSync(`supabase/migrations/${f}`, "utf8")); }
  catch (e) { console.log(`تعذّر ${f}: ${e.message}`); process.exit(1); }
}

let failed = 0;
const eq = (name, got, want) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : ` got=${JSON.stringify(got)} want=${JSON.stringify(want)}`}`);
};
const id = (n) => `00000000-0000-0000-0000-00000000000${n}`;
const [O, D, S] = [id(1), id(2), id(3)];
const c1 = id("c"), c2 = id("d");
const val = async (q) => Object.values((await db.query(q)).rows[0])[0];
const as = async (u, q) => {
  await db.exec(`set request.jwt.claim.sub = '${u}'; set role authenticated;`);
  try { await db.query(q); return true; } catch { return false; } finally { await db.exec("reset role; set request.jwt.claim.sub = '';"); }
};
const add = (u, clinic, pid) => as(u, `insert into public.clinic_patients(user_id, id, data, clinic_id) values ('${u}', '${pid}', '{}', '${clinic}')`);

for (const u of [O, D, S]) await db.exec(`insert into auth.users(id, email) values ('${u}', '${u}@x.invalid')`);
await db.exec(`insert into public.clinics(id, name, owner_id) values ('${c1}', 'a', '${O}'), ('${c2}', 'b', '${O}');
  insert into public.clinic_members(clinic_id, user_id, role) values ('${c1}','${O}','owner'), ('${c1}','${D}','doctor'), ('${c1}','${S}','secretary'), ('${c2}','${O}','owner');`);
await add(O, c1, "p1"); await add(S, c1, "p2"); await add(O, c2, "p3");

eq("النقل لسكرتيرة مرفوض", await as(O, `select public.request_account_deletion('${S}')`), false);
eq("الرفض لا يغيّر شيئًا", await val(`select count(*)::int from public.clinics where archived_at is not null`), 0);
eq("طلب مع نقل لطبيب", await as(O, `select public.request_account_deletion('${D}')`), true);
eq("الطبيب صار المالك", await val(`select owner_id from public.clinics where id='${c1}'`), D);
eq("العيادة الأخرى مؤرشفة", await val(`select archived_at is not null from public.clinics where id='${c2}'`), true);
eq("المؤرشفة لا تقبل إضافة", await add(O, c2, "p4"), false);
eq("المنقولة تعمل", await add(D, c1, "p5"), true);
await db.exec(`select private.purge_deleted_accounts()`);
eq("لا حذف قبل 120 يومًا", await val(`select count(*)::int from auth.users`), 3);
await as(O, `select public.cancel_account_deletion()`);
eq("التراجع يفك الأرشفة", await add(O, c2, "p6"), true);
await as(O, `select public.request_account_deletion()`);
await db.exec(`update private.account_deletions set purge_at = now() - interval '1 day'`);
eq("الحذف النهائي لحساب واحد", await val(`select private.purge_deleted_accounts()`), 1);
eq("مرضى العيادة المنقولة باقون كلهم", await val(`select count(*)::int from public.clinic_patients where clinic_id='${c1}'`), 3);
eq("العيادة المؤرشفة وبياناتها حُذفت", await val(`select count(*)::int from public.clinic_patients where clinic_id='${c2}'`), 0);
await as(S, `select public.request_account_deletion()`);
await db.exec(`update private.account_deletions set purge_at = now()`);
await db.exec(`select private.purge_deleted_accounts()`);
eq("حذف سكرتيرة لا يحذف ما أدخلته", await val(`select count(*)::int from public.clinic_patients where clinic_id='${c1}'`), 3);
console.log(failed ? `${failed} إخفاق` : "كل الاختبارات نجحت");
process.exit(failed ? 1 : 0);
