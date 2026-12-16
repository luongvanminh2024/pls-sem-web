# PLS plug-in, part 2: estimate the model with seminr and register the plug-in.
# Source for the algorithm: seminr::estimate_pls (Ray, Danks & Calero Valdez),
# following Hair et al. (2021), PLS-SEM Using R.

#' Estimate a PLS path model.
#'
#' @param model `model` object of model.schema.json (parsed JSON, lists).
#' @param data data.frame with the indicator columns.
#' @param settings run_settings (model.schema.json); missing values use defaults.
#' @return A seminr pls_model.
pls_run <- function(model, data, settings) {
  s <- pls_settings(settings)
  spec <- pls_build_seminr(model)
  inner <- switch(s$inner_weights,
    path_weighting = seminr::path_weighting,
    path_factorial = seminr::path_factorial
  )
  missing_value <- if (is.null(s$missing_value)) NA else s$missing_value
  res <- tryCatch(
    suppressMessages(seminr::estimate_pls(
      data = data,
      measurement_model = spec$measurement,
      structural_model = spec$structural,
      inner_weights = inner,
      missing_value = missing_value,
      maxIt = as.integer(s$max_iterations),
      stopCriterion = as.integer(s$stop_criterion)
    )),
    error = function(e) plsweb_abort("estimation_failed", conditionMessage(e))
  )
  # seminr reports non-convergence through `iterations` reaching maxIt.
  if (!is.null(res$iterations) && res$iterations >= s$max_iterations) {
    plsweb_abort("not_converged", sprintf("No convergence after %d iterations", res$iterations),
      list(iterations = res$iterations)
    )
  }
  res
}

# Wrapped in functions so the plug-in files can be sourced in any order.
register_analysis(
  "pls",
  validate = function(model, data) pls_validate(model, data),
  run = function(model, data, settings) pls_run(model, data, settings),
  to_result = function(fit, model, settings) pls_to_result(fit, model, settings)
)
