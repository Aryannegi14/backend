FROM node:18-alpine

WORKDIR /app

# Install dependencies
COPY package.json package-lock.json* ./
RUN npm ci --production

# Copy source
COPY src ./src

ENV NODE_ENV=production
EXPOSE 10000

CMD ["node", "src/server.js"]
