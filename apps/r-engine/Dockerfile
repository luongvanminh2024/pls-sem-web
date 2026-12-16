# R compute service image: plumber + mirai + seminr on a pinned R version.
# Build (from apps/r-engine):  docker build -t plsweb-r-engine .
# Run:                         docker run --rm -p 8000:8000 plsweb-r-engine
# The tag and digest pin the exact R 4.6.2 / Ubuntu base; renv.lock pins every R package.
ARG R_IMAGE=rocker/r-ver:4.6.2@sha256:b344cf44c8cfb787d9e091cb88a9694fbc771e7600edaa7b545030babfc05bf3
FROM ${R_IMAGE}

# System libraries the R package binaries link against (list reported by renv::restore):
# sodium/httpuv/curl for plumber, uv for fs, icu for stringi, glpk/xml2 for igraph (seminr plots).
# curl is also used by renv downloads and by container health checks.
RUN apt-get update \
    && apt-get install -y --no-install-recommends \
       curl libcurl4-openssl-dev libssl-dev libsodium-dev libuv1-dev zlib1g-dev \
       libicu-dev libglpk-dev libxml2-dev libx11-dev \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Restore packages first (cached layer): only re-runs when renv.lock changes.
# PPM serves pre-built Linux binaries, so restore takes minutes, not an hour.
ENV RENV_CONFIG_PPM_ENABLED=TRUE \
    RENV_CONFIG_SANDBOX_ENABLED=FALSE
COPY renv.lock renv.lock
RUN Rscript -e "install.packages('renv', quiet = TRUE)" \
    && Rscript -e "renv::restore(lockfile = 'renv.lock', library = .libPaths()[1], prompt = FALSE)" \
    && Rscript -e "for (p in c('seminr', 'plumber', 'mirai', 'digest', 'jsonlite')) library(p, character.only = TRUE)" \
    && rm -rf /tmp/* /root/.cache

# Application code.
COPY R/ R/

# Run as a non-root user.
RUN useradd --create-home --uid 10001 engine
USER engine

ENV PORT=8000
EXPOSE 8000
CMD ["Rscript", "R/main.R"]
