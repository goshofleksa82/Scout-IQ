# Containerized Worker integration sandbox. Hosted frontend runs on Sites.
FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run typecheck && npm test && npm run build
FROM node:22-bookworm-slim
ENV NODE_ENV=production WRANGLER_SEND_METRICS=false
WORKDIR /app
COPY --from=build --chown=node:node /app /app
USER node
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=7s CMD node -e "fetch('http://127.0.0.1:8080/api/health/live').then(r=>{if(!r.ok)process.exit(1)}).catch(()=>process.exit(1))"
CMD ["node","scripts/container-preview.mjs"]
