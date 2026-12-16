# HMAC-SHA256 request signing between Django and the R engine (dev/plan.md, section 12).
# Signed string: "<timestamp>\n<METHOD>\n<path>\n<sha256 hex of body>".
# Headers: X-Plsweb-Timestamp (unix seconds) and X-Plsweb-Signature (hex).
# A timestamp older or newer than SIGNATURE_MAX_SKEW_S is rejected to stop replays.

SIGNATURE_MAX_SKEW_S <- 300

#' Read HMAC_SECRET; the service refuses to start without a long enough secret.
hmac_secret <- function() {
  secret <- Sys.getenv("HMAC_SECRET", "")
  if (nchar(secret) < 32) {
    stop("HMAC_SECRET must be set to at least 32 characters (see .env.example)", call. = FALSE)
  }
  secret
}

#' Hex SHA-256 of a raw vector or string.
sha256_hex <- function(x) {
  if (is.character(x)) x <- charToRaw(enc2utf8(x))
  digest::digest(x, algo = "sha256", serialize = FALSE)
}

#' Signature for one request (also used by tests and dev tools).
sign_request <- function(secret, timestamp, method, path, body_raw) {
  payload <- paste(timestamp, toupper(method), path, sha256_hex(body_raw), sep = "\n")
  digest::hmac(secret, payload, algo = "sha256", serialize = FALSE)
}

#' Compare two strings in constant time, so timing does not leak the signature.
constant_time_equal <- function(a, b) {
  if (!is.character(a) || !is.character(b) || nchar(a) != nchar(b)) return(FALSE)
  x <- utf8ToInt(a)
  y <- utf8ToInt(b)
  sum(bitwXor(x, y)) == 0
}

#' Check the signature headers of a plumber request.
#'
#' @return NULL when valid, otherwise a short reason string (logged, not returned in detail).
verify_request <- function(req, secret, now = as.numeric(Sys.time())) {
  ts <- req$HTTP_X_PLSWEB_TIMESTAMP
  sig <- req$HTTP_X_PLSWEB_SIGNATURE
  if (is.null(ts) || is.null(sig)) return("missing signature headers")
  ts_num <- suppressWarnings(as.numeric(ts))
  if (is.na(ts_num) || abs(now - ts_num) > SIGNATURE_MAX_SKEW_S) return("timestamp outside allowed window")
  body <- req$bodyRaw %||% raw(0)
  expected <- sign_request(secret, ts, req$REQUEST_METHOD, req$PATH_INFO, body)
  if (!constant_time_equal(tolower(sig), expected)) return("bad signature")
  NULL
}
