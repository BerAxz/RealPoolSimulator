FROM node:22.22.2-bookworm-slim@sha256:9f6d5975c7dca860947d3915877f85607946403fc55349f39b4bc3688448bb6e AS build
WORKDIR /pool
COPY . .
RUN npm ci --engine-strict && npm run build

FROM build AS runtime
RUN npm prune --omit=dev --ignore-scripts

FROM node:22.22.2-bookworm-slim@sha256:9f6d5975c7dca860947d3915877f85607946403fc55349f39b4bc3688448bb6e AS server
WORKDIR /pool
COPY --from=runtime /pool/node_modules ./node_modules
COPY --from=runtime /pool/packages ./packages
COPY --from=runtime /pool/apps/server ./apps/server
# Accounts live in a volume that takes its owner from here.
RUN install -d -o node -g node -m 700 /data
USER node
ENV HOST=0.0.0.0 PORT=3000 PROXY=1 NODE_ENV=production
# A first obstacle for code of somebody else: no shell and no files beyond the
# game. A worker can get round it, so the real walls are those of compose.yaml.
CMD ["node","--permission","--allow-worker","--allow-fs-read=/pool","--allow-fs-read=/data","--allow-fs-write=/data","apps/server/dist/index.js"]

FROM caddy:2-alpine@sha256:003a97808e781aa9f7e75cc2f43d34d461099031faf5e20faefb9f61126836f0 AS edge
COPY --from=build /pool/apps/web/dist /srv
COPY Caddyfile /etc/caddy/Caddyfile
