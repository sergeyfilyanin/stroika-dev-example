FROM node:18-alpine

WORKDIR /app

RUN apk add --no-cache \
    curl \
    python3 \
    make \
    g++ \
    vips-dev

COPY package.json .
COPY package-lock.json .

RUN npm ci --silent

COPY . .

RUN mkdir -p uploads/images uploads/documents uploads/thumbnails && \
    chmod -R 755 uploads/

EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=10s --start-period=40s --retries=3 \
    CMD curl -f http://localhost:8000/api/health || exit 1

CMD ["npm", "start"]
