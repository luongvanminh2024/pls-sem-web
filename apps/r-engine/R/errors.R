# Typed errors: every failure the engine reports carries a stable machine `code`
# (see job.schema.json `error.code`) so Django can show a translated message.

#' Signal an engine error with a machine-readable code.
#'
#' @param code Snake-case error code, e.g. "invalid_model".
#' @param message Short technical message for logs (never shown raw to users).
#' @param params Named list of values for the i18n placeholders.
plsweb_abort <- function(code, message, params = list()) {
  cond <- structure(
    class = c("plsweb_error", "error", "condition"),
    list(code = code, message = message, params = params, call = NULL)
  )
  stop(cond)
}

#' Convert any condition into the `error` object of a job_status message.
as_job_error <- function(cond) {
  if (inherits(cond, "plsweb_error")) {
    return(list(code = cond$code, message = conditionMessage(cond), params = cond$params))
  }
  list(code = "internal", message = conditionMessage(cond))
}
