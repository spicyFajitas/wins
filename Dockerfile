FROM node:24.24.0-alpine3.24 AS runtime

FROM alpine:3.24.4
RUN apk add --no-cache --upgrade libstdc++ \
      'busybox>=1.37.0-r35' 'busybox-binsh>=1.37.0-r35' 'ssl_client>=1.37.0-r35' \
      'libcrypto3>=3.5.10-r0' 'libssl3>=3.5.10-r0' \
      'musl>=1.2.6-r3' 'musl-utils>=1.2.6-r3' 'zlib>=1.4-r0' \
    && addgroup -g 1000 node && adduser -D -u 1000 -G node node
COPY --from=runtime /usr/local/bin/node /usr/local/bin/node
WORKDIR /app
COPY package.json server.js store.js backup.js ./
COPY public ./public
USER node
ENV WINS_DB=/data/wins.sqlite
EXPOSE 3000
CMD ["node", "server.js"]
