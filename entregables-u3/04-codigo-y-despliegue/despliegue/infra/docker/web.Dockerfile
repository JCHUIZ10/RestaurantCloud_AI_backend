FROM node:22.23.3-alpine AS build

WORKDIR /web

COPY apps/web/package.json apps/web/package-lock.json ./
RUN npm ci

COPY apps/web/ ./

# Las variables VITE_* se fijan en tiempo de build.
ARG VITE_USE_REAL_API=true
ARG VITE_STRIPE_PUBLIC_KEY=
ARG VITE_SHOW_DEMO_WIDGETS=false
# Vacío = la SPA llama a /api/v1 en su mismo origen (QA y la VM). Con la SPA en CloudFront (etapa 4) se compila
# con la URL absoluta de la API, por ejemplo https://api.aurea.it.com/api/v1 (infra/aws/publicar-spa.sh).
ARG VITE_API_URL=
ENV VITE_API_URL=${VITE_API_URL} \
    VITE_USE_REAL_API=${VITE_USE_REAL_API} \
    VITE_STRIPE_PUBLIC_KEY=${VITE_STRIPE_PUBLIC_KEY} \
    VITE_SHOW_DEMO_WIDGETS=${VITE_SHOW_DEMO_WIDGETS}

RUN npm run build

FROM caddy:2.8.4-alpine

ARG APP_VERSION=dev
ARG GIT_COMMIT=unknown

LABEL org.opencontainers.image.title="restaurantcloud-web" \
      org.opencontainers.image.version="${APP_VERSION}" \
      org.opencontainers.image.revision="${GIT_COMMIT}"

COPY infra/caddy/Caddyfile /etc/caddy/Caddyfile
COPY --from=build /web/dist /srv
