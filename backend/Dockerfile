FROM oven/bun:1 AS base
WORKDIR /app
COPY package.json bun.lock* ./
COPY packages/shared/package.json ./packages/shared/
COPY backend/package.json ./backend/
RUN bun install --frozen-lockfile || bun install
COPY . .
WORKDIR /app/backend
ENV PORT=3000
EXPOSE 3000
CMD ["bun", "run", "src/index.ts"]
