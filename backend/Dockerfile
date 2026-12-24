FROM golang:1.27-alpine AS build
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY . .
RUN CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o /api ./cmd/api

FROM alpine:latest
RUN apk add --no-cache ca-certificates tzdata && adduser -D app && mkdir -p /data/uploads && chown -R app /data
ENV UPLOAD_DIR=/data/uploads
VOLUME /data
USER app
COPY --from=build /api /api
EXPOSE 8080
ENTRYPOINT ["/api"]
