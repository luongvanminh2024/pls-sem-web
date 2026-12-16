# Analysis plug-in registry (Strategy + Registry, dev/plan.md section 7).
# Each analysis registers validate(), run() and to_result(); adding a method means
# adding a folder under R/analyses/ and one register_analysis() call, nothing else.

.analyses <- new.env(parent = emptyenv())

#' Register an analysis plug-in.
#'
#' @param name Registry name used in job requests, e.g. "pls".
#' @param validate function(model, data) -> list of problems (empty = valid).
#' @param run function(model, data, settings) -> fitted object.
#' @param to_result function(fit, model, settings) -> result document (result.schema.json).
register_analysis <- function(name, validate, run, to_result) {
  stopifnot(is.function(validate), is.function(run), is.function(to_result))
  assign(name, list(name = name, validate = validate, run = run, to_result = to_result),
    envir = .analyses
  )
  invisible(name)
}

#' Look up a registered analysis; unknown names are a client error.
get_analysis <- function(name) {
  if (!exists(name, envir = .analyses, inherits = FALSE)) {
    plsweb_abort("unknown_analysis", sprintf("Unknown analysis '%s'", name), list(name = name))
  }
  get(name, envir = .analyses, inherits = FALSE)
}

#' Names of all registered analyses.
list_analyses <- function() sort(ls(.analyses))

#' Validate, run and convert in one call; the single entry point used by jobs.
#'
#' @return A result document (list) ready to serialise as JSON.
run_analysis <- function(name, model, data, settings = list()) {
  analysis <- get_analysis(name)
  problems <- analysis$validate(model, data)
  if (length(problems) > 0) {
    plsweb_abort("invalid_model", paste(vapply(problems, `[[`, "", "message"), collapse = "; "),
      list(count = length(problems), first = problems[[1]]$code)
    )
  }
  started <- Sys.time()
  fit <- analysis$run(model, data, settings)
  result <- analysis$to_result(fit, model, settings)
  result$duration_ms <- as.integer(round(as.numeric(difftime(Sys.time(), started, units = "secs")) * 1000))
  result
}
