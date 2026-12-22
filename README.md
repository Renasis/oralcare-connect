# OralCare Connect

Dental clinic management system (web) with a patient mobile app planned. First clinic: Celestial Dental Clinic, Binangonan, Rizal. Capstone project.

## Status

**Working**
- Sign-in, password reset and role-based access (admin, staff, dentist)
- Firestore security rules for user profiles

Other pages are placeholders.

**Planned**
- Web: accounts, configurable clinic name, logo and colors, patient approval, schedules, appointments, queue, dental records, billing records, inventory, chat inbox
- App (Flutter): registration, booking, records, bills, chatbot with staff handoff

## Stack
React, Vite, TypeScript, Tailwind CSS v4, Firebase (Auth, Firestore, Hosting; Spark plan), Playwright

## Folders
- `web/` web system
- `mobile/` Flutter app (not started)
- `firebase.json`, `.firebaserc`, `firestore.rules`, `firestore.indexes.json` Firebase setup

## Requirements
Node 22, Java 21, Git

## Run locally (PowerShell)
Install once:

    cd web
    npm install

Terminal 1, project root:

    npx firebase-tools emulators:start --project demo-oralcare

Terminal 2, `web/` (creates test accounts; repeat after restarting emulators):

    $env:FIRESTORE_EMULATOR_HOST="127.0.0.1:8080"
    $env:FIREBASE_AUTH_EMULATOR_HOST="127.0.0.1:9099"
    node --experimental-strip-types scripts/seed-emulator.ts

Terminal 3, `web/`:

    npm run dev

## Tests
With the emulators running and seeded, from `web/`:

    npm run build
    node --experimental-strip-types --test firestore.rules.test.ts
    npx playwright test

## Security
Never commit `.env` files, keys or service account files. Use made-up patient data only.
