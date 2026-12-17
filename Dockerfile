# Tarragona Port Lab: Go service + static site in one small image.
FROM golang:1.23-alpine AS build
WORKDIR /src
COPY server/ ./
RUN CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o /out/port-lab .

FROM alpine:3.20
RUN adduser -D -H -u 10001 portlab && mkdir -p /data && chown portlab /data
COPY --from=build /out/port-lab /usr/local/bin/port-lab
COPY docs/ /site/
ENV PORTLAB_LISTEN=0.0.0.0:8093 \
    PORTLAB_SITE=/site \
    PORTLAB_CABINET=/data/cabinet.json \
    PORTLAB_COMMENTS=/data/comments.json \
    PORTLAB_JOURNAL=/data/events.jsonl \
    PORTLAB_ORIGIN=
USER portlab
VOLUME /data
EXPOSE 8093
ENTRYPOINT ["port-lab"]
