# Working in this repo

Notes for coding agents (and people) changing this code.

## Check your work before you push

```bash
npm run verify
```

This runs every check CI runs, in the same order, and stops at the first failure. It needs no secrets and no network beyond `npm ci`. If it passes, CI should pass. A full run takes about two minutes.

To run one layer while you work:

| Command | What it checks | Time |
|---|---|---|
| `npm run lint` | ESLint. Warnings are allowed, errors fail. | ~10 s |
| `npm run typecheck` | The web app, the phone app, every package, the config files and the E2E tests. | ~30 s |
| `npm run check:shared` | `supabase/functions/_shared` matches `packages/`. Fix with `npm run sync:shared`. | 1 s |
| `npm test` | Unit tests (Vitest, Node), including the RLS tests that run on PGlite and the phone app's logic. | ~10 s |
| `npm run test:mobile` | Phone app component tests (Jest with jest-expo and React Native Testing Library). Renders the screens and shared UI, no device needed. | ~10 s |
| `npm run build` | Production build of the web app. | ~10 s |
| `npm run test:stories` | Renders every Storybook story in Chromium and runs its play function. | ~20 s |
| `npm run test:e2e` | Playwright: builds the app in demo mode and drives it at phone and desktop sizes. | ~40 s |

Run a single test file with `npx vitest run packages/core/src/stock.test.ts`, `npx playwright test e2e/pantry.spec.ts` or `npm run test:mobile -- test/screens/pantry.test.tsx`.

**If you changed anything under `supabase/`**, also run the database tests. They need Docker, so `npm run verify` does not run them:

```bash
npm run db:start
npm run test:db
```

After adding or changing a migration, run `npm run db:reset` before `npm run test:db`. See `supabase/tests/README.md`. CI runs these tests (`.github/workflows/supabase.yml`) only on pushes that change `supabase/`.

CI (`.github/workflows/ci.yml`) runs on every push to every branch. When a CI job fails, read its log. For E2E failures, the run has a `playwright-report` artifact with a screenshot and trace for each failed test.

## Which tests to add

Add a test with every change in behaviour. Pick the lowest layer that can catch the bug:

- **Logic** (anything in `packages/core`, `packages/data`, `apps/web/src/stores`, helpers next to components): a unit test next to the file, named `<file>.test.ts`. Most bugs belong here. Use `vi.useFakeTimers()` and `vi.setSystemTime()` for anything that depends on today's date.
- **Phone app logic** (anything in `apps/mobile/src` that renders nothing): a Vitest test next to the file, named `<file>.test.ts`. `npm test` runs it. Vitest cannot load React Native, so these tests see a stub in its place (`apps/mobile/test/react-native-stub.ts`); mock any other Expo module the file imports with `vi.mock`.
- **A phone screen or shared phone UI** (`apps/mobile/app`, `apps/mobile/src/ui`, `apps/mobile/src/features`): a Jest test named `<file>.test.tsx`. `npm run test:mobile` runs it. Put a test of a shared piece next to it in `src/`. Put screen and flow tests in `apps/mobile/test/screens/`, never in `app/`: expo-router would take a file there for a route. `openApp()` in `apps/mobile/test/app.tsx` renders the whole app in demo mode at a given route.
- **How a component looks in each state**: a story in `apps/web/src/stories/`. Every story is a test: it fails if the component throws while rendering. Add a `play` function to test clicks and typing inside one component.
- **A user flow across pages** (add an item, put away shopping, check a barcode): a Playwright test in `e2e/`. See `e2e/README.md`.
- **A new web route** in `apps/web/src/App.tsx`: add it to `ROUTES` in `e2e/navigation.spec.ts`.
- **A migration, policy, database function or edge function**: a test in `supabase/tests/`. A new table goes in the lists in `household-isolation.test.ts`, and its policies in `rls.test.ts`.

Do not skip, delete or weaken a failing test to get CI green. If a test is wrong, fix the test and say why in the commit message.

## Things that are easy to get wrong

- **Layout.** This is a monorepo: `apps/web` (Vite), `apps/mobile` (Expo) and shared code in `packages/`. Read `docs/ARCHITECTURE.md` for what may import what. The phone app has unit tests (Vitest) and component tests (Jest), and CI bundles it for Android. Nothing runs it on a real device or emulator, so check camera, keyboard and gesture behaviour by hand in Expo Go.
- **Two test runners in `apps/mobile`.** `*.test.ts` files run in Vitest (`npm test`), `*.test.tsx` files in Jest (`npm run test:mobile`). Jest is there because React Native and Expo only run under jest-expo's preset. A `.tsx` test that Vitest picked up, or a `.ts` test Jest picked up, would fail to load.

- **Demo mode.** Without `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` the web app runs on local data kept in the browser (see the data layer section of `docs/ARCHITECTURE.md`). Story and E2E tests use demo mode. The database tests cover the database, the edge functions, and the sync code in `packages/data` (`supabase/tests/sync.test.ts`). They do not cover realtime, sign-in screens, or the household functions in `packages/data/src/household.ts`, so test those by hand against a local stack when you change them.
- **Database.** Read `supabase/README.md` before changing anything in `supabase/`. Never run `supabase db push`, and never link this repo to the hosted project from a script: it is shared with another app.
- **Shared allergy code.** Edit `packages/verdict-engine` and `packages/food-data`, then run `npm run sync:shared`. Never edit `supabase/functions/_shared/verdict-engine` or `_shared/food-data` by hand.
- **Allergy verdicts are safety-critical.** Changes to the verdict engine need tests in `packages/verdict-engine/test/`, including the fixture-based tests against real labels in `fixtures/labels/`.

## Browser and Docker for tests

Story and E2E tests use Chromium through Playwright. In CI and on a new machine, install it once with `npx playwright install chromium`. In Claude Code cloud sessions a Chromium is preinstalled at `/opt/pw-browsers/chromium` and the configs use it automatically (see `scripts/chromium-path.ts`). Set `PLAYWRIGHT_CHROMIUM_PATH` to use a different binary.

The database tests need a running Docker daemon. In Claude Code cloud sessions Docker is installed but not started. Start it with `sudo dockerd > /tmp/dockerd.log 2>&1 &` before `npm run db:start`.
