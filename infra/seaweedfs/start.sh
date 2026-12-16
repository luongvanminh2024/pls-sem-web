#!/bin/sh
# Starts SeaweedFS with one S3 identity whose keys come from the environment
# (S3_ACCESS_KEY / S3_SECRET_KEY, set in infra/.env). The keys never live in a committed file.
set -eu
: "${S3_ACCESS_KEY:?S3_ACCESS_KEY is not set}"
: "${S3_SECRET_KEY:?S3_SECRET_KEY is not set}"
umask 077
cat > /tmp/s3.json <<JSON
{"identities":[{"name":"plsweb","credentials":[{"accessKey":"${S3_ACCESS_KEY}","secretKey":"${S3_SECRET_KEY}"}],"actions":["Admin","Read","Write","List","Tagging"]}]}
JSON
exec weed server -dir=/data -ip.bind=0.0.0.0 -master.volumeSizeLimitMB=1024 \
  -s3 -s3.port=8333 -s3.config=/tmp/s3.json
