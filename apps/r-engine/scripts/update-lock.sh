#!/usr/bin/env bash
# Regenerates renv.lock INSIDE the service base image, so versions match the Linux build.
# Run from apps/r-engine (PowerShell):
#   docker run --rm -v "${PWD}:/work" -w /work rocker/r-ver:4.6.2 bash scripts/update-lock.sh
# Add the package to Imports in DESCRIPTION first; renv snapshots what DESCRIPTION declares.
set -euo pipefail
apt-get update -qq
apt-get install -y -qq --no-install-recommends curl libcurl4-openssl-dev libssl-dev libsodium-dev libuv1-dev zlib1g-dev libicu-dev libglpk-dev libxml2-dev libx11-dev > /dev/null
Rscript scripts/update-lock.R
