#!/usr/bin/env bash
set -e
echo "=== Building frontend ==="
cd frontend
npm ci
npm run build
cd ..
echo "=== Installing backend ==="
cd backend
npm ci
# NODE_ENV=production skips devDependencies (the prisma CLI), so use a pinned copy
# to generate the client from the current schema.
npx --yes prisma@5.22.0 generate
echo "=== Build complete ==="