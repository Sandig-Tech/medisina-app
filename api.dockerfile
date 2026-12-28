
FROM alpine:latest

RUN apk update && apk upgrade && apk add --no-cache nodejs npm libc6-compat && \
        adduser -D medisina-api

WORKDIR /home/medisina-api

COPY . .

USER medisina-api

EXPOSE 8787

CMD ["npm", "run", "start", "-w", "apps/api"]
