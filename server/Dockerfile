FROM node:22-alpine

# ffmpeg is required to extract audio-only .m4a streams (-vn -c:a copy)
RUN apk add --no-cache ffmpeg

WORKDIR /app

# Install production dependencies only
COPY package*.json ./
RUN npm ci --omit=dev

# Copy standalone audio backend
COPY server ./server

ENV NODE_ENV=production
ENV PORT=3002
ENV HOST=0.0.0.0

EXPOSE 3002

CMD ["node", "server/index.js"]
