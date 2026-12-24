# syntax=docker/dockerfile:1
# Multi-stage image. The build stage installs everything and builds the
# self-contained .output. The runtime stage ships only .output plus the
# migration SQL files: the server resolves its dependencies from the traced
# .output/server/node_modules, and migrations run through
# scripts/db-migrate.mjs, which reuses @nuxthub/core's own migration logic
# without needing a full `nuxt prepare` at startup. The Chromium headless
# shell is enough for PDF rendering (roughly 400 MB smaller than full
# Chromium). Built on the target architecture so libSQL gets the matching
# native binding.
FROM node:26-bookworm-slim AS build
WORKDIR /app
# Node 26 images no longer bundle corepack.
RUN npm install --global corepack && corepack enable
COPY . .
# Build, then collect everything the runtime needs into .output:
# - playwright/playwright-core as real directories (the pnpm symlinks are
#   unusable from the runtime stage), so the browser layer can be installed
#   from them and cached;
# - @nuxthub/core (patched), pathe, unstorage, destr and anymatch: the
#   import closure of scripts/db-migrate.mjs beyond what nitro already
#   traced into .output/server/node_modules;
# - the libSQL native binding for this platform: .output was traced from
#   source and @libsql/client loads the binding at runtime;
# - the pdf.js fake worker: pdf.mjs dynamically imports its sibling
#   pdf.worker.mjs at runtime (Node text extraction), which Nitro's
#   tracer cannot see;
# - the migrate runner itself, placed inside .output/server so its imports
#   resolve from .output/server/node_modules.
RUN pnpm install --frozen-lockfile && pnpm build \
  && cp -rL node_modules/playwright "$(dirname "$(realpath node_modules/playwright)")/playwright-core" .output/server/node_modules/ \
  && CORE=$(realpath node_modules/@nuxthub/core) && STORE=$(dirname "$(dirname "$CORE")") \
  && mkdir -p .output/server/node_modules/@nuxthub .output/server/node_modules/@libsql \
  && cp -rL "$CORE" .output/server/node_modules/@nuxthub/core \
  && cp -rL "$STORE/pathe" "$STORE/unstorage" "$STORE/destr" .output/server/node_modules/ \
  && cp -rL "$(dirname "$(realpath "$STORE/unstorage")")/anymatch" .output/server/node_modules/ \
  && cp -rL node_modules/.pnpm/@libsql+linux-*@*/node_modules/@libsql/linux-* .output/server/node_modules/@libsql/ \
  && cp node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs .output/server/node_modules/pdfjs-dist/legacy/build/ \
  && cp scripts/db-migrate.mjs .output/server/db-migrate.mjs

FROM node:26-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production
ENV PLAYWRIGHT_BROWSERS_PATH=/opt/ms-playwright
# Copy the playwright CLI first so the browser layer stays cached across
# application code changes.
COPY --from=build /app/.output/server/node_modules/playwright node_modules/playwright
COPY --from=build /app/.output/server/node_modules/playwright-core node_modules/playwright-core
# Install the browser and its system libraries in one cached layer; wipe the
# apt lists afterwards.
RUN node node_modules/playwright/cli.js install --with-deps chromium-headless-shell \
  && rm -rf /var/lib/apt/lists/*
# The SQL files only: drizzle's meta/ snapshots must not ship, the migration
# runner would try to execute them (the build-time NuxtHub copy filters the
# same way).
COPY --from=build /app/.output ./.output
# Only *.sql — drizzle's meta/ snapshots must not land in the migrations dir
# (the runner executes every file it finds there as SQL).
COPY --from=build /app/server/db/migrations/sqlite/*.sql .data/db/migrations/sqlite/

# Apply pending migrations, then start the server.
ENTRYPOINT ["sh", "-c", "node .output/server/db-migrate.mjs && exec node .output/server/index.mjs"]
