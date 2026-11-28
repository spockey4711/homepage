# Multi-stage build for the homepage (docs/DEPLOY.md), after the garage's
# Dockerfile: install and build with pnpm, then ship only Next's standalone
# output on a plain Node image. Node follows .nvmrc.

FROM node:24-alpine AS base
ENV NEXT_TELEMETRY_DISABLED=1
WORKDIR /app

FROM base AS deps
# Keep in step with PNPM_VERSION in .github/workflows/ci.yml. Not pinned via
# package.json#packageManager: pnpm 12 records that field in the lockfile.
# npm instead of corepack: corepack is deprecated and leaves Node after 24.
ARG PNPM_VERSION=12.23.0
RUN npm install -g "pnpm@${PNPM_VERSION}"
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile

FROM deps AS build
# Cookieless Umami analytics. NEXT_PUBLIC_* values are inlined at build time, so
# they are build args; both default empty, which leaves the tag out.
ARG NEXT_PUBLIC_UMAMI_SRC=
ARG NEXT_PUBLIC_UMAMI_WEBSITE_ID=
ENV NEXT_PUBLIC_UMAMI_SRC=$NEXT_PUBLIC_UMAMI_SRC
ENV NEXT_PUBLIC_UMAMI_WEBSITE_ID=$NEXT_PUBLIC_UMAMI_WEBSITE_ID
COPY . .
RUN pnpm build

FROM node:24-alpine AS runtime
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV HOSTNAME=0.0.0.0
ENV PORT=3000
WORKDIR /app
RUN addgroup -S homepage && adduser -S -G homepage homepage
# Strava token and activity cache (docs/STRAVA.md). compose.yaml mounts a named
# volume here, which takes the ownership of this directory on first use.
RUN mkdir /data && chown homepage:homepage /data
ENV DATA_DIR=/data
# The standalone output carries server.js, the traced node_modules and content/
# (read at build time for the prerendered pages, traced for the rest).
COPY --from=build --chown=homepage:homepage /app/.next/standalone ./
COPY --from=build --chown=homepage:homepage /app/.next/static ./.next/static
COPY --from=build --chown=homepage:homepage /app/public ./public
USER homepage
EXPOSE 3000
# The app is healthy when it renders the home page. start-interval keeps the
# first check quick so deploy/deploy-remote.sh does not wait a full interval.
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --start-interval=2s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:3000/').then((r) => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"]
CMD ["node", "server.js"]
