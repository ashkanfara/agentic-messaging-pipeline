FROM node:20-slim

WORKDIR /app

COPY package.json package-lock.json* ./
RUN npm install --omit=dev --no-audit --no-fund

COPY src ./src
COPY eval ./eval
COPY scripts ./scripts

ENV NODE_ENV=production
ENV PORT=8080
EXPOSE 8080

# Defaults to the mock provider — a real deployment must set
# LLM_PROVIDER=anthropic and ANTHROPIC_API_KEY as environment variables
# (or a secrets manager), never baked into the image.
ENV LLM_PROVIDER=mock

CMD ["node", "src/server/index.js"]
