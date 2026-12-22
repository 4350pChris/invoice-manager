# Build the application on the target architecture so Nitro includes the
# matching native libSQL bindings. This stage is also the `migrate` tool image.
FROM node:26-bookworm-slim AS build
WORKDIR /app
# Node 26 images no longer bundle corepack.
RUN npm install --global corepack && corepack enable
COPY . .
RUN pnpm install --frozen-lockfile && pnpm build \
  && cp -rL node_modules/playwright "$(dirname "$(realpath node_modules/playwright)")/playwright-core" .output/server/node_modules/

# Runtime with Chromium for PDF generation.
FROM node:26-bookworm-slim
WORKDIR /app
ENV PLAYWRIGHT_BROWSERS_PATH=/opt/ms-playwright
COPY --from=build /app/.output ./.output
RUN node .output/server/node_modules/playwright/cli.js install --with-deps chromium
ENTRYPOINT ["node", ".output/server/index.mjs"]
