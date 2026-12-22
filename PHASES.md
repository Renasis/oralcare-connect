# PHASES.md - OralCare Connect Development Phases

## Phase 1: Project Setup
- Initialize repo, .gitignore, folder structure (web/, mobile/)
- Firebase project config (capstone-9a677, demo-oralcare)
- Firebase emulators (auth, firestore, hosting)
- Node/Java/Git verification
- TailwindCSS + Vite + React + TypeScript setup
- Commit: Basic project setup (8651374)

## Phase 2: UI Foundation
- Theme, branding, shared components (Button, Input, Card, etc.)
- Layout with responsive sidebar, document.title
- UI Preview page
- Commit: UI foundation (eda1be5)

## Phase 3: Auth & Login Module
- AuthProvider with users/{uid} Firestore reads
- LoginForm, ProtectedRoutes, role-based routing
- Firestore rules: role/status from users doc (no custom claims)
- Emulator seed script with 7 accounts
- Playwright smoke tests (8 tests)
- Commit: login module (cdf8fb2), rules fix (87540fd)

## Phase 4: A1a Bug Fix
- Fix: redirect to dashboard after sign-in via AuthProvider useEffect
- Remove navigate("/") from LoginForm; navigate based on auth state
- Playwright smoke tests: all 8 pass
- Firebase rules tests: 23/23 pass
- Build + typecheck pass
- Merge feat/login into main
- Commit: A1a fix (894698b)

## A1a Status: DONE