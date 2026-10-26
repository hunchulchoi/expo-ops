FROM node:22.23.4-alpine AS runner
WORKDIR /app

COPY package*.json ./
COPY apps/api/package*.json ./apps/api/
RUN npm ci --workspace=@expo-ops/api --omit=dev

COPY apps/api ./apps/api

WORKDIR /app/apps/api
ENV PORT=3101
ENV NODE_ENV=production
ENV DB_PATH=/app/apps/api/data/expo-ops.db

RUN mkdir -p /app/apps/api/data

EXPOSE 3101

CMD ["node", "src/server.js"]
