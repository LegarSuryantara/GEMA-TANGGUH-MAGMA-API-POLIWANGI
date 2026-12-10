# Backend GEMA-TANGGUH. Tidak ada nilai rahasia di file ini: semua lewat .env / env_file.
FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production

COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY . .
RUN mkdir -p uploads && chown -R node:node uploads
USER node

EXPOSE 8084
# Migrasi dijalankan otomatis sebelum server start (aman diulang).
CMD ["sh", "-c", "npx knex migrate:latest && node app.js"]
