FROM node:24-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY index.html tsconfig.json vite.config.ts storage.mjs telegram-auth.mjs access-store.mjs telegram-bot.mjs server.mjs ./
COPY tgcloud/lib/state-core.js tgcloud/lib/markdown.js ./tgcloud/lib/
COPY src ./src
RUN npm run build

FROM node:24-alpine AS runtime
WORKDIR /app

ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=8080
ENV DATA_DIR=/app/data

COPY --from=builder /app/dist ./dist
COPY storage.mjs telegram-auth.mjs access-store.mjs telegram-bot.mjs server.mjs ./
COPY tgcloud/lib/state-core.js tgcloud/lib/markdown.js ./tgcloud/lib/

RUN mkdir -p /app/data && chown -R node:node /app/data

USER node
EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:8080/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "server.mjs"]
