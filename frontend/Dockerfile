FROM oven/bun:1 AS deps
WORKDIR /app
COPY package.json bun.lock* ./
COPY packages/shared/package.json ./packages/shared/
COPY frontend/package.json ./frontend/
RUN bun install --frozen-lockfile || bun install
COPY . .
WORKDIR /app/frontend
RUN bun run build
EXPOSE 3001
CMD ["bun", "run", "start"]
