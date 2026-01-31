######################## Base ########################
FROM node:20-bookworm-slim AS base
ARG TIMEZONE="Asia/Dhaka"
ENV TZ=$TIMEZONE
WORKDIR /var/www
ENV PATH="/var/www/node_modules/.bin:$PATH"

RUN apt-get update && \
    DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends \
      ca-certificates tzdata dumb-init git && \
    ln -sf /usr/share/zoneinfo/$TZ /etc/localtime && echo $TZ > /etc/timezone && \
    apt-get clean && rm -rf /var/lib/apt/lists/*

RUN groupadd -g 10001 app && useradd -m -u 10001 -g 10001 -s /usr/sbin/nologin app

######################## Deps (for build) ########################
FROM base AS deps
COPY ./app/package*.json ./
ARG BUILD_MODE=production
RUN --mount=type=cache,target=/root/.npm \
    echo "Build mode: $BUILD_MODE"; \
    set -eux; \
    if [ ! -f package-lock.json ]; then npm install --package-lock-only --no-audit --no-fund; fi; \
    if [ "$BUILD_MODE" = "development" ]; then \
      npm ci --include=dev --no-audit --no-fund; \
    else \
      npm ci --no-audit --no-fund; \
    fi

######################## Build ########################
FROM deps AS build
COPY ./app/ ./

RUN npm run build --if-present \
  || ( [ -f tsconfig.json ] && npx -y -p typescript -p tsc-alias sh -c 'tsc && tsc-alias' ) \
  || echo "No build step and no tsconfig.json; skipping compile"

RUN rm -rf node_modules

RUN find . -type d -exec chmod 750 {} \; && find . -type f -exec chmod 640 {} \;

######################## Runtime (PRODUCTION) ########################
FROM base AS prod

ARG GITHUB_TOKEN
ARG APP_PORT=5001
ENV NODE_ENV=production \
  APP_PORT=$APP_PORT \
  HOME=/home/app \
  NPM_CONFIG_CACHE=/tmp/.npm \
  npm_config_cache=/tmp/.npm \
  NPM_CONFIG_UPDATE_NOTIFIER=false \
  npm_config_update_notifier=false

RUN mkdir -p /tmp/.npm ${HOME} && chown -R 10001:10001 /tmp ${HOME}

COPY --chown=app:app --from=deps /var/www/package*.json /var/www/
# Configure git to use GITHUB_TOKEN for private GitHub dependencies
RUN if [ -n "$GITHUB_TOKEN" ]; then \
  git config --global url."https://${GITHUB_TOKEN}:x-oauth-basic@github.com/".insteadOf "https://github.com/" && \
  git config --global url."https://${GITHUB_TOKEN}:x-oauth-basic@github.com/".insteadOf "git@github.com:" && \
  git config --global url."https://${GITHUB_TOKEN}:x-oauth-basic@github.com/".insteadOf "ssh://git@github.com/"; \
  fi
RUN --mount=type=cache,target=/root/.npm npm ci --omit=dev --no-audit --no-fund

COPY --chown=app:app --from=build /var/www /var/www

RUN printf '%s\n' \
  '#!/bin/sh' \
  'set -eu' \
  'umask 027' \
  'mkdir -p /tmp/.npm' \
  'cd /var/www' \
  'ENTRY="${APP_ENTRY:-}"' \
  'if [ -z "$ENTRY" ]; then ENTRY=$(node -e "try{process.stdout.write(require(\"./package.json\").main||\"\");}catch(e){process.stdout.write(\"\");}") ; fi' \
  'if [ -z "$ENTRY" ]; then ENTRY="dist/index.js"; fi' \
  'echo "Starting (NODE_ENV=$NODE_ENV, TZ=$TZ) on port ${APP_PORT}; entry: $ENTRY"' \
  'exec node "$ENTRY"' \
  > /usr/local/bin/entrypoint && chmod 0755 /usr/local/bin/entrypoint

USER 10001:10001
EXPOSE ${APP_PORT}

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "const http=require('http');const p=process.env.APP_PORT||5001;http.get({host:'127.0.0.1',port:p,path:'/health',timeout:4000},r=>process.exit(r.statusCode<500?0:1)).on('error',()=>process.exit(1))"

ENTRYPOINT ["/usr/bin/dumb-init","--","/usr/local/bin/entrypoint"]

######################## Runtime (DEVELOPMENT) ########################
FROM base AS dev
ARG APP_PORT=5001
ENV NODE_ENV=development \
  APP_PORT=$APP_PORT \
  HOME=/home/app \
  NPM_CONFIG_CACHE=/tmp/.npm \
  npm_config_cache=/tmp/.npm \
  NPM_CONFIG_UPDATE_NOTIFIER=false \
  npm_config_update_notifier=false
RUN mkdir -p /tmp/.npm ${HOME} && chown -R 10001:10001 /tmp ${HOME}

# Copy package.json and package-lock.json, then install ALL deps (including dev) as root
COPY ./app/package*.json /var/www/

# Accept GitHub token as build argument
ARG GITHUB_TOKEN
# Configure git to use the token for GitHub access
RUN if [ -n "$GITHUB_TOKEN" ]; then \
    git config --global url."https://${GITHUB_TOKEN}:x-oauth-basic@github.com/".insteadOf "https://github.com/" && \
    git config --global url."https://${GITHUB_TOKEN}:x-oauth-basic@github.com/".insteadOf "git@github.com:" && \
    git config --global url."https://${GITHUB_TOKEN}:x-oauth-basic@github.com/".insteadOf "ssh://git@github.com/"; \
  fi
RUN --mount=type=cache,target=/root/.npm npm ci --include=dev --no-audit --no-fund

# Now copy the rest of the app
COPY ./app/ /var/www
# Fix permissions for app user
RUN chown -R 10001:10001 /var/www /tmp/.npm

RUN printf '%s\n' \
  '#!/bin/sh' \
  'set -eu' \
  'umask 027' \
  'mkdir -p /tmp/.npm' \
  'cd /var/www' \
  'echo "Starting DEV (NODE_ENV=$NODE_ENV, TZ=$TZ) on port ${APP_PORT}"' \
  'if npm run | grep -q "^  watch$"; then exec npm run watch; fi' \
  'if npm run | grep -q "^  start$"; then exec npm run start; fi' \
  'if command -v tsx >/dev/null 2>&1 && [ -f src/index.ts ]; then exec npx tsx src/index.ts; fi' \
  'echo "No dev/start script; add watch or start" && exit 1' \
  > /usr/local/bin/entrypoint-dev && chmod 0755 /usr/local/bin/entrypoint-dev

USER 10001:10001
EXPOSE ${APP_PORT}
ENTRYPOINT ["/usr/bin/dumb-init","--","/usr/local/bin/entrypoint-dev"]
