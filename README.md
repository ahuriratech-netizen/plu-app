# PLU Mobi System

Start both, then open the browser.

## 1. Backend (API)
Double-click start-backend.bat  -> http://localhost:4000
Manual:  cd backend  &&  node src/index.js

## 2. Frontend (UI)
Double-click start-frontend.bat  -> http://localhost:5175
Manual:  cd frontend  &&  npm run dev

## 3. Open
    http://localhost:5175

Demo logins (PIN 123456 for all):
- CADRE    +256779100001  Amina Nakato
- OFFICER  +256779100010  Mohammed Ssemakula
- ADMIN    +256779100006  David Ssekandi
- DUAL     +256779100011  Sarah Nabbosa

Ports: backend :4000, frontend :5175

## Deploying (Render)
On every start, `npm run start:render` first runs `scripts/deploy-db-sync.js`, which
updates the database to match `prisma/schema.prisma` and seeds roles/permissions.
- It refuses any change that would delete data (dropped columns/tables, type changes)
  and logs `[db-sync] !!!` lines instead; the API still starts.
- `RBAC_SUPER_ADMIN_PC=PC-xxxxxx` (env var) makes that member SUPER_ADMIN. Without it, no
  one is made SUPER_ADMIN in production (admins still get ADMIN from `isAdmin`).
- `SKIP_DB_SYNC=true` turns the step off.
