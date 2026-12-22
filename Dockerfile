FROM node:22-alpine AS dependencies

RUN apk add --no-cache libc6-compat openssl
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

FROM dependencies AS build

COPY . .
RUN npm run db:generate && npm run build

FROM node:22-alpine AS runtime

RUN apk add --no-cache libc6-compat openssl \
  && addgroup --system --gid 1001 nodejs \
  && adduser --system --uid 1001 nextjs

WORKDIR /app
ENV NODE_ENV=production

COPY --from=build --chown=nextjs:nodejs /app ./

USER nextjs
EXPOSE 3000

CMD ["sh", "-c", "npm run db:deploy && exec npm start"]
