FROM node:22-alpine

# Install ffmpeg, python3, and latest yt-dlp binary for reliable audio-only extraction
RUN apk add --no-cache ffmpeg python3 curl ca-certificates \
  && curl -L https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp -o /usr/local/bin/yt-dlp \
  && chmod a+rx /usr/local/bin/yt-dlp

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
