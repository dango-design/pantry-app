-- A small stand-in for the parts of a Supabase database that the pantry
-- migrations need. The RLS tests run it in PGlite before the migrations.
--
-- auth.uid() reads the setting request.jwt.claim.sub, and auth.jwt() reads
-- request.jwt.claims, the same settings PostgREST sets on Supabase. A test
-- signs in as a user by setting them and switching to the authenticated role.

create role anon nologin noinherit;
create role authenticated nologin noinherit;
create role service_role nologin noinherit bypassrls;

create schema auth;
grant usage on schema auth to anon, authenticated, service_role;

create table auth.users (
    id uuid primary key,
    email text
);

create function auth.uid()
returns uuid
language sql
stable
as $$
    select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid;
$$;

create function auth.jwt()
returns jsonb
language sql
stable
as $$
    select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb;
$$;

grant execute on function auth.uid() to anon, authenticated, service_role;
grant execute on function auth.jwt() to anon, authenticated, service_role;

create publication supabase_realtime;
