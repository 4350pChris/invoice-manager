# Multi-stage image. The build stage installs everything, builds the
# self-contained .output and prunes node_modules to production dependencies.
# The runtime stage takes the result plus the Chromium headless shell (enough
# for PDF rendering, roughly 400 MB smaller than installing full Chromium).
# Built on the target architecture so Nitro includes the matching native
# libSQL bindings.
FROM node:26-bookworm-slim AS build
WORKDIR /app
# Node 26 images no longer bundle corepack.
RUN npm install --global corepack && corepack enable
COPY . .
# Build, then prune to production dependencies only. The pruned tree stays
# because `nuxt-db migrate` re-runs `nuxt prepare` at container start, which
# loads the Nuxt config and therefore the production module tree.
# --ignore-scripts skips the root postinstall (nuxt prepare), which is
# re-run at startup anyway. Playwright is stripped from node_modules
# afterwards: the server resolves it from .output/server/node_modules (the
# cp above), and the runtime stage copies real playwright directories to
# the same paths, which would collide with pnpm's symlinks.
RUN pnpm install --frozen-lockfile && pnpm build \
  && pnpm prune --prod --ignore-scripts \
  && cp -rL node_modules/playwright "$(dirname "$(realpath node_modules/playwright)")/playwright-core" .output/server/node_modules/ \
  && rm -rf node_modules/playwright node_modules/playwright-core node_modules/.bin/playwright node_modules/.pnpm/playwright@* node_modules/.pnpm/playwright-core@*

FROM node:26-bookworm-slim
WORKDIR /app
# Production mode keeps the dev-only Nuxt modules (eslint, test-utils) out
# of the startup `nuxt prepare` (see nuxt.config.ts).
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
COPY --from=build /app/. ./
# Ships the pruned node_modules, .output, .nuxt and the source files
# (nuxt.config.ts, server/db) that the startup `nuxt prepare` of
# `nuxt-db migrate` reads and regenerates from.

# Apply pending migrations, then start the server.
ENTRYPOINT ["sh", "-c", "node_modules/.bin/nuxt-db migrate && exec node .output/server/index.mjs"]
