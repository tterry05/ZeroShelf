# ZeroShelf

## Quickstart

Install dependencies:

```bash
npm install
```

Check the app:

```bash
npm run build:check
```

## Build Commands

### Local Android dev client

```bash
npm run android:dev-client
```

### Android dev client with EAS

```bash
npm run android:dev-client:eas
```

### Local production Android APK

```bash
npm run android:apk:local
```

### Android production APK with EAS

```bash
npm run android:apk:eas
```

### Android production build for Play Store

```bash
npm run build:android:production
```

### Legacy Android aliases

```bash
npm run build:android:dev
npm run build:android:local
npm run build:android:production-apk
```

### iOS dev build with EAS

```bash
npm run build:ios:dev
```

### iOS preview build with EAS

```bash
npm run build:ios:preview
```

### iOS production build with EAS

```bash
npm run build:ios:production
```

## Auth Setup

For Google auth:

- Enable Google provider in Supabase.
- Use a Google OAuth client of type `Web application`.
- Put the Supabase callback URL in Google redirect URIs.
- Allow `zeroshelf://**` in Supabase redirect URLs.
- Test the flow in a development build or standalone app, not Expo Go.

For email/password auth:

- Keep email auth enabled in Supabase.
- Leave email confirmation on so new accounts verify through the magic-link email.
- Allow `zeroshelf://**` in Supabase redirect URLs.
- Test the flow in a development build or standalone app, not Expo Go.

## USDA Import Status

The USDA ingredient import path is complete and verified.

- Live import run completed
- Verification script passed
- Ingredient normalization and recipe ingredient backfill are in place

What is not covered by USDA:

- retail SKU pricing
- product packaging
- barcode-driven grocery cataloging

If you want those, they need a second data source.
