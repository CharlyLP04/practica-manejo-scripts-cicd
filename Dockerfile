# Imagen base ligera y reproducible para el entorno de liberación y producción
FROM node:20-alpine

WORKDIR /app

# Metadatos del artefacto
LABEL org.opencontainers.image.title="NovaTasks API" \
      org.opencontainers.image.description="API REST del caso de estudio CI/CD" \
      org.opencontainers.image.version="1.0.0"

COPY package*.json ./
RUN npm ci --omit=dev 2>/dev/null || npm install --omit=dev

COPY src/ ./src/

ENV NODE_ENV=production
ENV PORT=3000
ENV APP_VERSION=1.0.0

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/health || exit 1

USER node

CMD ["node", "src/server.js"]
