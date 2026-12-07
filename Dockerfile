# Builder Stage
FROM node:22-alpine AS builder

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .

RUN npm run build


# Production Stage
FROM node:22-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

# Copy compiled app
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/knexfile.js ./knexfile.js
COPY --from=builder /app/src/migrations ./migrations
COPY --from=builder /app/ecosystem.config.cjs ./ecosystem.config.cjs

# Cretate user in order to ROOT user
RUN addgroup -S appgroup && adduser -S appuser -G appgroup
RUN chown -R appuser:appgroup /app

USER appuser

EXPOSE 3001

# CMD ["node", "dist/liver/bin.js"]
CMD [ "./node_modules/.bin/pm2-runtime", "start", "ecosystem.config.cjs" ]