# Database tests

Tests that run against a real local Supabase stack: the migrations, row-level security, the functions the app calls, and the edge functions' sign-in check. They need Docker.

```bash
npm run db:start   # start the local stack (first run downloads images, about 1 to 2 minutes)
npm run test:db    # run the tests (about 15 s)
npm run db:reset   # after adding or changing a migration: apply all of them to a fresh database
npm run db:stop    # stop the stack and delete its data
```

CI runs these in `.github/workflows/supabase.yml`, only on pushes that change something under `supabase/`.

`scripts/supabase.sh` runs the Supabase CLI at the version the tests use. It only starts the services the tests need (database, auth, REST API, gateway, edge runtime). The local stack has nothing to do with the hosted project. Never run `db push` or `link` with it. See `supabase/README.md`.

## What is tested

| File | What it checks |
|---|---|
| `schema.test.ts` | Every migration file follows the rules in `supabase/README.md` (one transaction, records its version, nothing in `public`, no trigger on `auth.users`). Running a file twice fails and changes nothing. After all migrations: RLS on every table, no access for `anon`, `search_path` pinned on every function, a policy for every granted command, the realtime tables, and the list of `SECURITY DEFINER` functions signed-in users can call. |
| `user-setup.test.ts` | `ensure_user_setup()`: creates the profile, household and default list once, even when called many times at once. |
| `household-isolation.test.ts` | A user in one household cannot read, add, change or delete rows of another household in any table. Built-in recipes, the usage log, check constraints, and access without signing in. |
| `membership.test.ts` | Joining by invite code, new invite codes, roles, removing members, transferring ownership and leaving. |
| `edge-functions.test.ts` | The four AI functions refuse requests without a signed-in user (no token, the publishable key, the legacy anon key), and every function starts. |

## Writing tests

- Make new users in each test with `createUser()` from `helpers.ts`. It signs them in with the publishable key, like the app, and calls `ensure_user_setup()`. Do not share users between files.
- Act as a user through `user.client`. Use `adminClient()` (secret key, skips RLS) only to set up or check data.
- A refused write comes back as error code `42501` (`expectDenied`). A refused read or a refused update or delete comes back as an empty result, not an error, so check the data afterwards.
- When you add a table, add it to the lists in `household-isolation.test.ts`. When you add a `SECURITY DEFINER` function, review it for a caller check and add it to the list in `schema.test.ts`.
- Before each run, the setup restarts the edge runtime, because it keeps serving the version of a function it loaded first.
