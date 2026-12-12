# syntax=docker/dockerfile:1

FROM node:26.5.0-alpine AS dependencies
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN npm install --global pnpm@12.18.0 \
    && pnpm install --frozen-lockfile

FROM dependencies AS build
COPY . .
RUN pnpm build

FROM node:26.5.0-alpine AS production-dependencies
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN npm install --global pnpm@12.18.0 \
    && pnpm install --frozen-lockfile --prod

FROM node:26.5.0-alpine AS runtime
LABEL org.opencontainers.image.title="QAFCO HSE Backend"
ENV NODE_ENV=production
WORKDIR /app
RUN addgroup --system --gid 1001 appgroup \
    && adduser --system --uid 1001 --ingroup appgroup appuser
COPY --from=production-dependencies --chown=1001:1001 /app/node_modules ./node_modules
COPY --from=build --chown=1001:1001 /app/dist ./dist
COPY --chown=1001:1001 package.json ./
USER appuser
EXPOSE 5020
CMD ["node", "dist/main.js"]
