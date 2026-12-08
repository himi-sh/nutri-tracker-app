# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Project

NutriTrack: an offline-first nutrient tracker for Android/iOS, focused on Austria. Expo SDK 58, React Native 0.88, React 19.3, TypeScript (strict), Expo Router with typed routes. Requires Node.js 22.13+. Uses npm (`package-lock.json`), not bun.

```bash
npm install
npx expo start      # dev server (camera/location need a development build)
npm run typecheck   # tsc --noEmit
npm run lint        # expo lint
```

There is no test suite. Lint and typecheck are the checks to run before finishing.

## Design constraints (from README)

- **No backend, no accounts, no API keys.** All personal data (profile, food log, recipes, basket) stays on the device. Don't add a server, analytics, or a service that needs a key.
- Only search terms, barcodes, recipe ingredients and approximate location may go to the public APIs. Never send profile or log data. Requests use the generic `User-Agent` from `src/lib/api/http.ts`.
- Open Food Facts and OpenStreetMap data are ODbL: keep the in-app attribution.
- Web is for quick previews only. Open Food Facts search is blocked by CORS in browsers, so product search does not work on web.
- Nutrition targets are estimates, not medical advice.

## Architecture

- **Routing** (`src/app/`): the root `_layout.tsx` wraps everything in `AppProvider` and a `Stack`; each screen's header/presentation (modals for `food/[id]` and `scan`) is set there. `(tabs)/_layout.tsx` waits for `ready` and redirects to `/onboarding` when there is no profile. Tabs: Today (`index`), Add food (`log`), Shop (`stores`), Recipes. Profile is a stack screen opened from the Today header.
- **State** (`src/state/AppContext.tsx`): one React context (`useApp()`) holds profile, derived `targets`, per-day logs, recent foods, favorites, custom recipes and the recipe basket. Lists use `usePersistedList`, which writes to storage on every change. Daily logs are stored per day under `log:YYYY-MM-DD` and loaded on demand with `loadDay`. New persisted data should get a key in the `K` map there.
- **Storage** (`src/lib/kv.ts` / `kv.web.ts`): JSON get/set on `expo-sqlite/kv-store` on native, `localStorage` on web. The platform is chosen by Metro's `.web.ts` file extension, so both files must keep the same exports.
- **Passing foods between screens** (`src/lib/foodCache.ts`): a screen calls `putFood(food)` and navigates with only the id; the target screen reads it with `getFood(id)`. Don't serialize `Food` objects into route params.
- **Nutrition** (`src/lib/nutrition.ts`): Mifflin-St Jeor BMR → TDEE → macro targets. These depend on the diet settings in `src/lib/diets.ts`.
- **Diets** (`src/lib/diets.ts`): `DIETS` is the single place that sets per-diet macros, the Open Food Facts label filter (`productQuery`), and which TheMealDB categories are excluded or allowed. `fitsDiet()` is the client-side check used to badge and filter foods. Adding a diet means updating `DietId` in `types.ts` and this table.
- **API clients** (`src/lib/api/`): all go through `fetchJson` in `http.ts` (timeout, exponential backoff, retries on 5xx/429, treats HTML-on-200 as an error).
  - `openFoodFacts.ts`: search (search.openfoodfacts.org) and barcode lookup; `mapProduct` turns OFF products into `Food` (kJ→kcal, Atwater estimate, `incomplete` flag). Food ids are prefixed `off:`.
  - `osm.ts`: nearby stores via Overpass with several mirrors, then Nominatim as a fallback.
  - `mealdb.ts`: TheMealDB with the public test key `1` (needs a supporter key before a large public launch).
  - `src/lib/genericFoods.ts`: ~40 built-in foods that work offline.
- **UI** (`src/components/`): `theme.ts` holds the color palette, Bricolage Grotesque display fonts, `radius` and `space`. Use these tokens instead of hard-coded values. Shared primitives are in `ui.tsx`. The app is light-mode only (`userInterfaceStyle: "light"`).
- Import from `src/` with the `@/` alias.

## Native config

Permissions (camera for barcodes, location for stores) and plugins are set in `app.json`. The bundle id / package `com.nutritrack.app` is a placeholder to replace before publishing. Builds and store submission use EAS (`npx eas-cli@latest build|submit`).
