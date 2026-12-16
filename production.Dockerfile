# syntax=docker/dockerfile:1
FROM node:22.13.1-alpine AS build

WORKDIR /app

RUN --mount=type=cache,target=/root/.npm \
    npm install --global pnpm@10.28.1

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN --mount=type=cache,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile

COPY src ./src
COPY tsconfig.json tsconfig.build.json nest-cli.json ./
RUN pnpm run build

FROM node:22.13.1-alpine AS production-dependencies

WORKDIR /app

RUN --mount=type=cache,target=/root/.npm \
    npm install --global pnpm@10.28.1

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN --mount=type=cache,target=/root/.local/share/pnpm/store \
    pnpm install --prod --frozen-lockfile

FROM node:22.13.1-alpine AS runtime

ENV NODE_ENV=production
WORKDIR /app

COPY --from=production-dependencies --link --chown=1000:1000 /app/node_modules ./node_modules
COPY --from=build --link --chown=1000:1000 /app/dist ./dist
COPY --link --chown=1000:1000 package.json ./

LABEL org.opencontainers.image.title="QAFCO HSE backend"
EXPOSE 5002
USER 1000:1000
ENTRYPOINT ["node", "dist/main.js"]
