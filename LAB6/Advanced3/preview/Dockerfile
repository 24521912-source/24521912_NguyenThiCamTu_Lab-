# node:24.14.0-alpine, pinned by digest
FROM node@sha256:7fddd9ddeae8196abf4a3ef2de34e11f7b1a722119f91f28ddf1e99dcafdf114
WORKDIR /app
COPY app/ ./
USER node
ENV HOST=0.0.0.0
EXPOSE 4173
CMD ["node", "server.mjs"]
