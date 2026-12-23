FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build

FROM node:20-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY server/package*.json ./server/
RUN npm --prefix server ci --omit=dev --no-audit --no-fund
COPY server ./server
COPY --from=builder /app/dist ./dist
EXPOSE 4000
CMD ["node", "server/index.js"]
