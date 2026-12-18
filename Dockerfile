# The Arche app, for hosting. Keys come from environment variables, records are
# kept in /app/data (mount a volume there), and it listens on $PORT (default 3000).
FROM node:24-slim
RUN corepack enable
WORKDIR /app

# Patient with a slow network: the defaults give up after a minute.
ENV NPM_CONFIG_FETCH_TIMEOUT=600000 NPM_CONFIG_FETCH_RETRIES=6 NPM_CONFIG_FETCH_RETRY_MAXTIMEOUT=120000

# Each step is its own layer, so a failed download resumes here rather than at the start.
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
RUN pnpm --version
COPY agent/package.json agent/
COPY app/package.json app/
COPY backend/package.json backend/
COPY core/package.json core/
RUN pnpm install --frozen-lockfile

COPY . .
RUN pnpm app:build

ENV NODE_ENV=production
EXPOSE 3000
CMD ["pnpm", "app:serve"]
