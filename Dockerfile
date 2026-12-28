FROM node:24.16.0-alpine
WORKDIR /app
COPY package.json server.js store.js backup.js ./
COPY public ./public
USER node
ENV WINS_DB=/data/wins.sqlite
EXPOSE 3000
CMD ["node", "server.js"]
