# Immagine di produzione per il server Bussola (API AI / geo / suggerimenti / import).
# Contesto di build: radice del repository (D:\bussola). Pensata per hosting tipo Render/Railway/Fly.
FROM node:22-slim

WORKDIR /app

# Manifesti: installiamo solo i workspace server + core (le dipendenze dell'app non servono).
# app/package.json è copiato solo perché il package-lock del monorepo resti coerente.
COPY package.json package-lock.json ./
COPY app/package.json ./app/package.json
COPY packages/core/package.json ./packages/core/package.json
COPY server/package.json ./server/package.json
RUN npm ci --workspace @bussola/server --workspace @bussola/core --include=dev --no-audit --no-fund \
    && npm cache clean --force

ENV NODE_ENV=production

# Codice del server e della libreria condivisa: il TypeScript viene eseguito con tsx (già installato sopra).
COPY packages/core/src ./packages/core/src
COPY server/src ./server/src

# La piattaforma sceglie PORT (Render usa 10000); in locale il default resta 8787.
# La cache su disco (server/.data/cache) è effimera sui piani gratuiti: i dati utente restano sul telefono.
ENV HOST=0.0.0.0
ENV PORT=8787
EXPOSE 8787

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 8787) + '/api/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "--import", "tsx", "server/src/main.ts"]
