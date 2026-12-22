# OralCare Connect

Dental clinic management system (web) and patient portal (mobile). Generic, multi-tenant branding. Built on the Firebase Spark plan only — no paid services.

## Stack

- Web: React, Vite, TypeScript, Tailwind CSS v4, react-router-dom
- Backend: Firebase Auth + Firestore (security rules enforce permissions)
- Mobile: Flutter (Phase C, later)
- Emulators: Firebase Emulator Suite (`demo-oralcare`)

## Folders

```
web/                    React + Vite + TypeScript app
web/src/features/{auth,patients,services,clinic-settings,system-settings,schedules,appointments,queue}/
web/src/shared/         UI components, Firebase setup, types, branding provider
web/src/shared/theme.ts Runtime theme overrides (primary/accent colors)
mobile/                 Flutter patient app (Phase C)
firebase.json           Hosting + emulator config
.firebaserc             Project aliases (default=demo-oralcare, cap=capstone-9a677)
firestore.rules         Security rules (currently deny-all scaffold)
firestore.indexes.json  Firestore index declarations
.env.example            Environment placeholder (never commit real .env)
_local-memory/          Rules, requirements, design, status (not committed)
AGENTS.md               Agent instructions (not committed)
```

## How to run with the emulators

1. Install dependencies:
   ```
   cd web && npm install
   ```
2. Type check and build:
   ```
   npm run build   # runs tsc -b && vite build
   ```
3. Start the Firebase Emulator Suite (project `demo-oralcare`):
   ```
   npx firebase-tools emulators:start --project demo-oralcare
   ```
   This starts Auth, Firestore, and Hosting emulators.
4. Start the dev server:
   ```
   npm run dev
   ```

Notes
- Spark plan only. No Cloud Functions, Firebase Storage, or anything paid.
- Never deploy without being asked.
- `_local-memory/` and `AGENTS.md` are excluded from git via `.git/info/exclude`.

## License

Internal capstone project — no public license.
