FROM node:20-alpine

ENV NODE_ENV=production
WORKDIR /app

# Install dependencies first so the layer is cached between code changes.
COPY package*.json ./
RUN npm ci --omit=dev

COPY . .

# Uploaded product images are written here by multer.
RUN mkdir -p images \
    && chmod +x docker-entrypoint.sh \
    && chown -R node:node /app

USER node

# Most platforms (Render, Fly, Railway) inject PORT; 3000 is the local default.
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["./docker-entrypoint.sh"]
