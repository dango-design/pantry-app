# @pantry/mobile

The Pantry phone app. It is an Expo SDK 58 app (React Native 0.88, React 19.3, expo-router) that
runs in **Expo Go**, so you can try it on an Android phone without building anything. It uses the
same data as the web app through `@pantry/data`.

## Run it on an Android phone

1. Install **Expo Go** from the Play Store. It must be the build for SDK 58.
2. From the repo root, run `npm install` once, then `npm run mobile`.
3. Scan the QR code in the terminal with Expo Go. The phone and the Mac must be on the same Wi-Fi.
4. If the phone cannot reach the Mac (guest Wi-Fi, a work network), run `npm run mobile -- --tunnel`.
   Expo may ask to install its tunnel helper the first time.

`npm run android` in this folder does the same as `npm run mobile` and also tries to open an
Android emulator, which needs the Android SDK. This Mac has none, so use the QR code.

Expo Go cannot load custom native code. Use only modules that ship inside Expo Go: `expo-*`
packages, AsyncStorage, NetInfo, safe-area-context, screens, gesture-handler, reanimated, svg and
the like. Never run `expo prebuild` and never commit `ios/` or `android/`.

A standalone APK (an app you install without Expo Go) needs an EAS build later. Nothing in this
folder is published.

## Settings (env)

`app.config.ts` reads the Supabase settings when Expo starts and passes them to the app in
`extra`. `src/env.ts` reads them back with `expo-constants`. It takes the first value that is set:

| Setting | Read from |
|---------|-----------|
| Supabase URL | `EXPO_PUBLIC_SUPABASE_URL`, else `VITE_SUPABASE_URL` in the repo-root `.env.local` |
| Publishable key | `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, else `VITE_SUPABASE_PUBLISHABLE_KEY` in the repo-root `.env.local` |
| Web app URL (optional) | `EXPO_PUBLIC_WEB_URL` |
| Open Food Facts contact (optional) | `EXPO_PUBLIC_OFF_CONTACT_EMAIL`, else `VITE_OFF_CONTACT_EMAIL` in the repo-root `.env.local` |

So if the web app already works on this Mac, the phone app finds the same values with no extra
file. To override them, set the `EXPO_PUBLIC_` names in your shell or in `apps/mobile/.env.local`
(Expo CLI loads that file itself; it is git-ignored).

- **No Supabase settings:** the app runs in demo mode only. The sign-in form is disabled and says
  so; "Try the demo" still works. Data stays on the phone.
- **No web URL:** sign-up confirmation and password reset emails use the Supabase project's
  default Site URL, which belongs to the other app in the project. Set `EXPO_PUBLIC_WEB_URL` to
  the deployed web app (for example `https://pantry.example.com`) so those links open the web
  app. The app adds the trailing slash and `/reset-password` itself.
- Restart Expo after changing a setting. The values are read when Expo starts.
- Only the **publishable** key (`sb_publishable_...`) belongs here. It is made to ship inside apps
  and can only reach what row-level security allows. Never use a secret key.

## How data is wired

`src/data.ts` runs first (the root layout imports it before anything else). It:

- loads `react-native-url-polyfill` so supabase-js has a full `URL`,
- calls `configurePantryData` with AsyncStorage for the stores, the sync outbox and the session,
  `expo-crypto`'s `randomUUID` for ids, `detectSessionInUrl: false` and `useProcessLock: true`,
- calls `setAppActive()` from an AppState listener: token refresh pauses in the background, and
  coming back to the foreground syncs,
- calls `syncNow()` when NetInfo reports the network is back.

The root layout (`app/_layout.tsx`) wraps everything in `GestureHandlerRootView`,
`SafeAreaProvider` and `PantryAuthProvider`. The splash screen stays up until the auth state is
known. Until then the root layout renders no screens at all, so a link the app was opened with
(such as `pantry://pantry/item/<id>`) is still there when the screens mount. After that, while
sign-in or first-time setup runs again, a loading cover sits on top. If setup fails and the phone
has no saved household, a screen says so with "Try again" and "Sign out".

Signed out, only the `(auth)` screens exist. Signed in or in demo mode, the tabs and Settings
exist. `Stack.Protected` in the root layout does this, and `app/index.tsx` sends `/` to the right
place.

Rules for screens:

- Read and write data only through `@pantry/data` (stores, auth, sync, household, AI functions).
  ESLint blocks importing `@supabase/*` here.
- Put logic that does not need React Native in `@pantry/core`, where the web app can use it too.
- Use colors and sizes from `@/ui` (which reads `@pantry/tokens`), not hand-written values.
- Use the UI kit's piece when one fits (snackbar, menus, select fields, date field) instead of
  building another. If a screen needs something the kit lacks and a second tab could use it,
  add it to `src/ui`.
- Keyboard: put text fields inside `Screen` or `BottomSheet`. Both keep the focused field and the
  footer above the keyboard on Android and iOS, and let a tap on a button reach the button while
  the keyboard is open. A list you draw yourself (`scroll={false}`) needs
  `keyboardShouldPersistTaps="handled"`. Do not add keyboard code in a screen.

App-wide work runs once in the tabs layout (`app/(tabs)/_layout.tsx`), whichever tab is open:
`src/hooks/useStapleAutoAdd.ts` puts low staples on the shopping list when the app opens, when the
pantry or staples change, and when the app comes back to the foreground, like the web app's
`useStapleAutoAdd`.

## Folders and who owns them

Four screen agents work in parallel. Each edits only its own folders. The shell owns the shared
files; screen agents must not edit them. If a screen needs a change there, say so in your report.

| Owner | Folders |
|-------|---------|
| Pantry agent | `app/(tabs)/pantry/**`, `src/features/pantry/**` |
| Shopping agent | `app/(tabs)/shopping/**`, `src/features/shopping/**` |
| Plan agent | `app/(tabs)/plan/**`, `src/features/plan/**` |
| Allergy agent | `app/(tabs)/check/**`, `src/features/allergy/**` |
| Shell (shared) | `app/_layout.tsx`, `app/index.tsx`, `app/(tabs)/_layout.tsx`, `app/(auth)/**`, `app/settings/**`, `src/ui/**`, `src/hooks/**`, `src/foodOptions.ts`, `src/text.ts`, `src/data.ts`, `src/env.ts`, `src/authErrors.ts`, config files (`app.config.ts`, `package.json`, `tsconfig.json`, `eslint.config.js`, `jest.config.js`, CI), the test helpers in `test/` |

Each tab folder has its own `_layout.tsx` (a Stack) that its owner may edit, for example to add a
`Stack.Screen` with a title for a new screen. Each tab Stack sets `unstable_settings.anchor` to
`index`, so a deep link to a detail screen still has the tab's first screen under it.

`expo-camera`, `expo-image-picker` and `expo-haptics` are already installed. Adding another
package changes the shared `package.json` and `package-lock.json`, so only add one if a screen
cannot work without it: run `npx expo install <name>` in `apps/mobile` (so the version matches
SDK 58), check it ships in Expo Go, and say so in your report.

## Routes

To open another tab's screen, push its path as a string, for example
`router.push('/pantry/item/' + id)` or `router.push({ pathname: '/plan/recipe/[id]', params: { id } })`.

| Path | File | Owner |
|------|------|-------|
| `/pantry` | `app/(tabs)/pantry/index.tsx` | Pantry |
| `/pantry/item/[id]` | `app/(tabs)/pantry/item/[id].tsx` | Pantry |
| `/pantry/add` (edit with `?id=`) | `app/(tabs)/pantry/add.tsx` | Pantry |
| `/pantry/scan` | `app/(tabs)/pantry/scan.tsx` | Pantry |
| `/pantry/review` (`?kind=photo` or `receipt`) | `app/(tabs)/pantry/review.tsx` | Pantry |
| `/pantry/staple` (`?name=`) | `app/(tabs)/pantry/staple.tsx` | Pantry |
| `/plan` (week plan) | `app/(tabs)/plan/index.tsx` | Plan |
| `/plan/recipes` | `app/(tabs)/plan/recipes.tsx` | Plan |
| `/plan/recipe/[id]` (`?entry=` optional, the planned meal) | `app/(tabs)/plan/recipe/[id].tsx` | Plan |
| `/plan/recipe/edit` (`?id=` optional) | `app/(tabs)/plan/recipe/edit.tsx` | Plan |
| `/plan/recipe/cook` (`?id=`, optional `&entry=` and `&servings=`) | `app/(tabs)/plan/recipe/cook.tsx` | Plan |
| `/shopping` | `app/(tabs)/shopping/index.tsx` | Shopping |
| `/shopping/edit` (`?id=`) | `app/(tabs)/shopping/edit.tsx` | Shopping |
| `/shopping/put-away` | `app/(tabs)/shopping/put-away.tsx` | Shopping |
| `/check` (scan and result) | `app/(tabs)/check/index.tsx` | Allergy |
| `/check/profiles` | `app/(tabs)/check/profiles.tsx` | Allergy |
| `/check/profile/[id]` | `app/(tabs)/check/profile/[id].tsx` | Allergy |
| `/check/product/[gtin]` | `app/(tabs)/check/product/[gtin].tsx` | Allergy |
| `/check/chef-card` | `app/(tabs)/check/chef-card.tsx` | Allergy |
| `/settings` | `app/settings/index.tsx` | Shell |
| `/sign-in`, `/sign-up`, `/forgot-password` | `app/(auth)/*.tsx` | Shell |

Settings links to `/check/profiles`. Typed routes are off, so paths are plain strings.

## UI kit (`src/ui`)

Import from `@/ui` (the `@/` alias means `src/`). Each piece is small and uses the tokens.

| Piece | What it is for |
|-------|----------------|
| `Screen` | Outer frame: gray background, safe-area padding, sync banner, scroll view with pull-to-refresh (`syncNow`), a `footer` pinned above the keyboard, `scrollRef` for scrolling from code |
| `Text` | Text in the type scale (`title`, `heading`, `subheading`, `body`, `bodyStrong`, `caption`, `label`) |
| `Button` | `primary`, `secondary`, `ghost`, `danger`; sizes `sm`, `md`, `lg`; `loading` |
| `IconButton` | Round icon-only button with a 48dp touch area |
| `Icon` | Ionicons from `@expo/vector-icons` |
| `Card` | White rounded box with a thin border; tappable with `onPress` |
| `ListRow` | One line in a list or settings card: icon, title, subtitle, value or control, chevron |
| `SectionHeader` | Small heading above a group, with an optional action |
| `TextField` | Labelled text input with error or hint |
| `SearchField` | Rounded search box with clear button |
| `Chip` | Pill toggle for filters |
| `Badge` | Small rounded label for counts and status |
| `Notice` | Colored box with an icon and a sentence (error, warning, note) |
| `EmptyState` | Icon, title, message and button for an empty list |
| `Stepper` | − n + control |
| `BottomSheet` | Slide-up panel on React Native's `Modal`; moves up above the keyboard |
| `ActionSheet` | A menu of actions in a bottom sheet (row ⋮ buttons, long press, header menus). Closes, then runs the action |
| `SelectField`, `OptionSheet` | A form field that opens a sheet of choices; the sheet on its own. Options are `SelectOption` (`value`, `label`, optional `description`, `dotColor`, `detail`) |
| `ChoiceChips` | A labelled row of chips for picking one value, wrapping or scrolling sideways. Same options as `SelectField` |
| `DateField` | A yyyy-MM-dd date field; its sheet has optional quick choices, a typed date and a month calendar |
| `Snackbar`, `showSnackbar`, `hideSnackbar` | Short message at the bottom with Undo or another button. `showSnackbar(message, { undo })` from anywhere; render `<Snackbar />` on each screen that shows messages. A message shown before `router.back()` appears on the screen below |
| `useLastValue` | Keeps a sheet's content while it slides closed after its value was set to null |
| `describeDay` | "today", "tomorrow", "in 5 days", "3 days ago" for a date |
| `KeyboardAvoider` | Pads a view by the part the keyboard covers. Screen and BottomSheet use it; screens do not need it |
| `confirmDialog` | Yes/no question with the system dialog; resolves true or false |
| `FAB` | Floating round add button |
| `SyncBanner` | Strip shown only when a signed-in household is offline or sync failed |
| `LoadingView` | Centered spinner |
| `useSyncRefresh` | Pull-to-refresh state for a FlatList |
| `stackScreenOptions`, `tabRootOptions`, `HeaderSettingsButton` | Header look, and the settings gear on each tab |
| `colors`, `spacing`, `radii`, `fontSize`, `fontWeight`, `touchTarget` | Design values from `@pantry/tokens` |

Android details the kit already handles: ripple feedback (`android_ripple`) on every pressable,
48dp touch targets, safe areas with edge-to-edge drawing, keyboard avoidance (Android does not
shrink the window for the keyboard when the app draws edge-to-edge), and the system back button
closing sheets.

Not tested on an Android device yet: React Native sends no keyboard events for a text field inside
a `Modal` on Android, so a `BottomSheet` with a text field (the date sheet's typed date, the recipe
picker's search) may still sit under the keyboard there. Screens are not affected.

Choice lists for food fields (category, storage place, unit) are in `src/foodOptions.ts`, for
every tab.

## Commands

Run from the repo root:

| Command | What it does |
|---------|--------------|
| `npm run mobile` | Starts Expo (add `-- --tunnel` if the phone cannot connect) |
| `npm run typecheck:mobile` | Type-checks this app |
| `npm test` | Unit tests, this app's `*.test.ts` files included (Vitest) |
| `npm run test:mobile` | This app's component tests, the `*.test.tsx` files (Jest) |
| `npm run lint` | Lints the whole repo, this app included |

In this folder: `npx expo export --platform android` bundles the app without a phone (CI does
this), and `npx expo-doctor` checks the project setup.

## Tests

There are two kinds, and neither needs a phone or an emulator:

- **Logic tests**, `<file>.test.ts` next to the file in `src/`. They run in Vitest with the
  repo's other unit tests (`npm test`). Vitest runs in Node and cannot load React Native, so
  `react-native` is replaced by `test/react-native-stub.ts`. Mock other Expo modules with
  `vi.mock`.
- **Component tests**, `*.test.tsx`. They run in Jest on jest-expo's React Native preset with
  React Native Testing Library (`npm run test:mobile`). Shared pieces are tested next to their
  file in `src/`. Screens and flows are tested in `test/screens/`: `openApp('/shopping')` from
  `test/app.tsx` renders every route in `app/` in memory, in demo mode with the demo household,
  and opens that route. Never put a test file in `app/`: expo-router would treat it as a route.

`test/data.ts` puts the data layer in a given state, such as signed in and offline, for the sync
banner. `test/jest-setup.ts` mocks AsyncStorage and NetInfo, and hides two warnings that are
expected in tests.

What these tests do not cover: the camera and barcode scanner, the photo picker, haptics,
keyboard and gesture behaviour, and anything that only shows on a real device. Check those by hand
in Expo Go.
