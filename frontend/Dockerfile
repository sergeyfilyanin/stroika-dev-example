FROM node:18-alpine

WORKDIR /app

COPY package*.json ./

RUN npm ci --silent

RUN npm install -g serve

ARG REACT_APP_API_URL

ENV REACT_APP_API_URL=$REACT_APP_API_URL

COPY . .

RUN npm run build

RUN apk add --no-cache curl

RUN addgroup -g 1001 -S nodejs && \
    adduser -S nextjs -u 1001

RUN chown -R nextjs:nodejs /app/build

USER nextjs

EXPOSE 3000

CMD ["serve", "-s", "build", "-l", "3000"]
