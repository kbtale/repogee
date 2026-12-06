FROM node:24-slim AS dashboard-builder
WORKDIR /app/dashboard
COPY dashboard/package*.json ./
RUN npm ci
COPY dashboard/ ./
RUN npm run build

FROM rust:1-slim AS rust-builder
WORKDIR /app
RUN apt-get update && apt-get install -y pkg-config libssl-dev && rm -rf /var/lib/apt/lists/*
COPY Cargo.toml Cargo.lock ./
COPY src ./src
RUN cargo build --release

FROM ubuntu:24.04
RUN apt-get update && apt-get install -y ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY --from=rust-builder /app/target/release/repogee /app/repogee
COPY --from=dashboard-builder /app/dashboard/dist /app/dashboard/dist
ENV PORT=8080
ENV DASHBOARD_DIST_DIR=/app/dashboard/dist
EXPOSE 8080
CMD ["/app/repogee"]
