# ---- build ----
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY packages/core/package.json packages/core/
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
RUN npm ci
COPY . .
RUN npm test && npm run build

# ---- runtime ----
FROM node:22-alpine
WORKDIR /app/apps/api
ENV NODE_ENV=production PORT=4000 WEB_DIST=/app/apps/web/dist LEADS_FILE=/app/data/leads.json DB_FILE=/app/data/bryball.db UPLOADS_DIR=/app/data/uploads
COPY package.json package-lock.json /app/
COPY packages/core/package.json /app/packages/core/
COPY apps/api/package.json /app/apps/api/
COPY apps/web/package.json /app/apps/web/
RUN cd /app && npm ci --omit=dev --workspace @bryball/api --include-workspace-root=false && npm cache clean --force
COPY --from=build /app/apps/api/dist ./dist
COPY --from=build /app/apps/web/dist /app/apps/web/dist
RUN mkdir -p /app/data && chown -R node:node /app/data
USER node
EXPOSE 4000
HEALTHCHECK CMD wget -qO- http://localhost:4000/api/health || exit 1
CMD ["node", "--disable-warning=ExperimentalWarning", "dist/server.js"]
