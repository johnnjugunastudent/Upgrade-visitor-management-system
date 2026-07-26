FROM node:20-alpine AS builder
WORKDIR /app
COPY package.json ./
RUN corepack enable && pnpm install
COPY . .
RUN npx prisma generate && pnpm build

FROM node:20-alpine AS runner
WORKDIR /app
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/prisma ./prisma
EXPOSE 4000
CMD ["node", "dist/server.js"]
