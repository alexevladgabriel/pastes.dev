# Build stage
FROM oven/bun:1 AS build

ARG BYTEBIN_URL="data/"
ENV VITE_BYTEBIN_URL="${BYTEBIN_URL}"
# vite mode, e.g. "hostsrc" to build with .env.hostsrc
ARG BUILD_MODE="production"

WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile
COPY . ./
RUN bun run build --mode "${BUILD_MODE}"

# Run stage
FROM nginx:alpine
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
CMD ["nginx", "-g", "daemon off;"]
EXPOSE 80/tcp
