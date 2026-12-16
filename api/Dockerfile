# syntax=docker/dockerfile:1
FROM node:22-alpine

ENV NODE_ENV=production
WORKDIR /app

# Esta copiant la informació de configruació dels dos json que te el repo
COPY package.json package-lock.json ./
# Instal·lem només les dependències de producció i traiem npm de la imatge: l'API s'executa amb node i
# el npm de la imatge base porta cross-spawn 7.0.6 (CVE-2026-137199), que fa fallar Trivy al deploy.
RUN npm ci --omit=dev && npm cache clean --force \
 && rm -rf /usr/local/lib/node_modules/npm /usr/local/bin/npm /usr/local/bin/npx
COPY src ./src
# Carpetes de les fotos pujades (públiques) i de les proves de lliurament (privades): els volums
# hi munten a sobre i hereten el propietari node.
RUN mkdir -p /app/uploads /app/proofs && chown node:node /app/uploads /app/proofs

USER node
EXPOSE 3000
HEALTHCHECK --interval=10s --timeout=3s --start-period=5s --retries=5 \
  CMD node -e "fetch('http://127.0.0.1:3000/api/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "src/server.js"]
