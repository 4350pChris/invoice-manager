# Single-stage image with the application, the NuxtHub CLI and Chromium.
# Built on the target architecture so Nitro includes the matching native
# libSQL bindings.
FROM node:26-bookworm-slim
WORKDIR /app
# Node 26 images no longer bundle corepack.
RUN npm install --global corepack && corepack enable
ENV PLAYWRIGHT_BROWSERS_PATH=/opt/ms-playwright
COPY . .
RUN pnpm install --frozen-lockfile && pnpm build \
  && cp -rL node_modules/playwright "$(dirname "$(realpath node_modules/playwright)")/playwright-core" .output/server/node_modules/ \
  && node node_modules/playwright/cli.js install --with-deps chromium

# Apply pending migrations, then start the server.
ENTRYPOINT ["sh", "-c", "node_modules/.bin/nuxt-db migrate && exec node .output/server/index.mjs"]
