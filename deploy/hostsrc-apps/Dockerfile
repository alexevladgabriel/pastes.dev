# hostsrc Apps build for the paste frontend.
# Apps passes no --build-arg, so the hostsrc build settings are fixed here.
# Service settings: build method "dockerfile", dockerfile_path
# deploy/hostsrc-apps/Dockerfile, root_dir "/" (repo root), target_port 8080.

FROM node:lts AS build
# node images no longer ship yarn
RUN npm install --global yarn@1
WORKDIR /app
COPY package.json yarn.lock ./
RUN yarn install --frozen-lockfile
COPY . ./
# same origin: nginx below proxies /data/ to the bytebin service
ENV VITE_BYTEBIN_URL=/data/
RUN yarn build --mode hostsrc

# unprivileged nginx (uid 101, port 8080) runs on Docker and Podman nodes alike
FROM nginxinc/nginx-unprivileged:alpine
COPY deploy/hostsrc-apps/default.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist /usr/share/nginx/html
# the image's entrypoint puts /etc/resolv.conf's nameservers into
# NGINX_LOCAL_RESOLVERS, so "bytebin" resolves per request through the
# environment's DNS and nginx starts even before bytebin is up
ENV NGINX_ENTRYPOINT_LOCAL_RESOLVERS=1 \
    BYTEBIN_UPSTREAM=bytebin:8080
EXPOSE 8080
