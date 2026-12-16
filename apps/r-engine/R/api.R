# Plumber routes for the R engine. Keep this file thin: routes only parse input,
# call functions from other files and shape the response (dev/plan.md, section 6).

#' Liveness check (no HMAC signature required).
#'
#' Returns "ok" plus versions so callers can confirm which engine build is running.
#' @get /health
#' @serializer unboxedJSON
function() {
  list(
    status = "ok",
    engine_version = ENGINE_VERSION,
    r_version = paste(R.version$major, R.version$minor, sep = "."),
    seminr_version = as.character(utils::packageVersion("seminr"))
  )
}
