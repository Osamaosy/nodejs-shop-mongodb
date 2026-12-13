FROM node:20-alpine

WORKDIR /app

# Install dependencies first so the layer is cached between code changes.
COPY package*.json ./
RUN npm ci --omit=dev

COPY . .

# Uploaded product images are written here by multer.
RUN mkdir -p images

EXPOSE 3000

CMD ["node", "app.js"]
