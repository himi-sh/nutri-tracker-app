# NutriTrack

Nutrient tracker for Android and iOS (Expo / React Native), focused on Austria.

## Features

- **Profile and goals:** sex, age, height, weight, target weight, activity, goal (lose, maintain or gain) and diet. Daily targets for calories, energy (kJ), protein, carbs, fat, fiber and sugar come from the Mifflin-St Jeor formula.
- **Food log:** search products (Open Food Facts, Austrian products first), use ~40 built-in basic foods that work offline, or scan a barcode. Log by meal and see progress on the Today screen.
- **Nearby stores:** supermarkets around the user from OpenStreetMap (Overpass, with Nominatim as a fallback).
- **Products per store:** products sold at Billa, Spar, Hofer, Lidl, Penny, MPreis and others that fit the user's diet.
- **Recipes:** add store products to a basket and find recipes that use them (TheMealDB). Filter by meal category (Breakfast, Starter, Chicken, Vegetarian, Vegan, Dessert…). Categories and recipes that don't fit the diet are hidden.

## Free and safe by design

- No backend, no accounts, no API keys. All personal data (profile, food log) is stored only on the device (SQLite key-value store).
- Only food search terms, barcodes, recipe ingredients and the approximate location for the store search are sent to the public APIs below. Requests use a generic app name and contain no personal data.

| Service | Used for | Key | Licence / attribution |
| --- | --- | --- | --- |
| [Open Food Facts](https://world.openfoodfacts.org) | Nutrition data, barcodes, store products | none | ODbL, attribution shown in app |
| [OpenStreetMap](https://www.openstreetmap.org) Overpass + Nominatim | Nearby stores | none | ODbL, attribution shown in app |
| [TheMealDB](https://www.themealdb.com) | Recipes and meal categories | public test key `1` | Get a supporter key before a large public launch |

## Development

Requires **Node.js 22.13 or newer** (React Native 0.88 / Expo SDK 58).

```bash
npm install
npx expo start          # scan the QR code with a development build
npx tsc --noEmit        # typecheck
npx expo lint           # lint
```

Camera (barcode) and location use native modules. Test on a device with a development build (`npx eas-cli@latest build --profile development`) or Expo Go.

The web build is for quick previews only: Open Food Facts search blocks browser requests (CORS), so product search doesn't work on web. The phone apps are not affected.

## Publishing to Play Store and App Store

1. Set your own IDs in `app.json` (`ios.bundleIdentifier`, `android.package`, currently `com.nutritrack.app`) and replace the icons in `assets/`.
2. `npx eas-cli@latest login`, then `npx eas-cli@latest build:configure`.
3. Build: `npx eas-cli@latest build --platform all --profile production`. iOS builds run in the cloud, so no Mac is needed.
4. Submit: `npx eas-cli@latest submit --platform android` / `--platform ios`. You need a Google Play developer account ($25 one-time) and an Apple Developer account ($99/year).
5. The stores require a privacy policy URL. State that health data stays on the device and that location is used only to find nearby stores.

## Project structure

```
src/app/            screens (Expo Router)
  (tabs)/           Today, Add food, Stores, Recipes, Profile
  food/[id].tsx     amount + meal, add to log
  scan.tsx          barcode scanner
  store/[key].tsx   diet-matching products for a store
  recipe/[id].tsx   recipe details
src/lib/            nutrition math, diets, storage, API clients
src/components/     UI building blocks
src/state/          app state (profile, log, recipe basket)
```

Nutrition targets are estimates for healthy adults and are not medical advice.
