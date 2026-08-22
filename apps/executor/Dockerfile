# syntax=docker/dockerfile:1

FROM golang:1.26-bookworm AS builder

WORKDIR /src

COPY go.mod go.sum ./
RUN go mod download

COPY . .
RUN CGO_ENABLED=0 GOOS=linux go build -o /out/executor .

FROM debian:trixie-slim

ENV DEBIAN_FRONTEND=noninteractive

RUN apt-get update \
  && apt-get install -y --no-install-recommends ca-certificates curl \
  && install -d -m 0755 /etc/apt/keyrings \
  && curl -fsSL https://www.ucw.cz/isolate/debian/signing-key.asc -o /etc/apt/keyrings/isolate.asc \
  && printf '%s\n' \
    'Types: deb' \
    'URIs: http://www.ucw.cz/isolate/debian/' \
    'Suites: trixie-isolate' \
    'Components: main' \
    'Architectures: amd64' \
    'Signed-By: /etc/apt/keyrings/isolate.asc' \
    > /etc/apt/sources.list.d/isolate.sources \
  && apt-get update \
  && apt-get install -y --no-install-recommends \
    ca-certificates \
    g++ \
    isolate \
    nodejs \
    python3 \
  && apt-get purge -y --auto-remove curl \
  && rm -rf /var/lib/apt/lists/* \
  # The package expects systemd to hand it a cgroup; in a container the
  # entrypoint creates this subtree instead.
  && sed -i 's|^cg_root = .*|cg_root = /sys/fs/cgroup/isolate|' /etc/isolate \
  && grep -qx 'cg_root = /sys/fs/cgroup/isolate' /etc/isolate

COPY --from=builder /out/executor /usr/local/bin/executor
COPY --chmod=755 docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh

WORKDIR /workspace

ENTRYPOINT ["/usr/local/bin/docker-entrypoint.sh"]
