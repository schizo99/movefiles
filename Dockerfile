FROM node:24-alpine3.25 AS builder
WORKDIR /app
RUN corepack enable

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

COPY . .
RUN pnpm build

# ---

FROM alpine:3.25
WORKDIR /app

RUN apk add --no-cache libatomic libstdc++ su-exec \
    && addgroup -g 1000 node \
    && adduser -u 1000 -G node -s /bin/sh -D node

COPY --from=builder /usr/local/bin/node /usr/local/bin/node
COPY --from=builder /app/build ./build
COPY --chmod=755 entrypoint.sh /entrypoint.sh

ENV NODE_ENV=production
ENV PORT=3000
ENV PUID=1000
ENV PGID=1000

EXPOSE 3000

ENTRYPOINT ["/entrypoint.sh"]
CMD ["node", "build"]
