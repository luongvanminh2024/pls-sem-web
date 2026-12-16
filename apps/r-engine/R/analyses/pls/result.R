# PLS plug-in, part 3: turn a fitted seminr model into a result document
# (packages/schemas/result.schema.json). Labels are i18n keys; construct and
# indicator names are data. Thresholds: loadings < 0.708 warn, < 0.40 bad
# (Hair et al., 2021, PLS-SEM Using R, ch. 4).

LOADING_WARN <- 0.708
LOADING_BAD <- 0.40

empty_object <- function() stats::setNames(list(), character(0))

col <- function(key, label_key, type, decimals = NULL) {
  out <- list(key = key, label_key = label_key, type = type)
  if (!is.null(decimals)) out$decimals <- decimals
  out
}

#' Value of matrix m[row, col], or NULL when either name is absent.
cell <- function(m, row, col) {
  if (is.null(m) || !row %in% rownames(m) || !col %in% colnames(m)) return(NULL)
  unname(m[row, col])
}

#' Outer loading or weight of one indicator; two-stage HOC dimensions live in the first stage.
indicator_value <- function(fit, item, construct, what) {
  m <- if (what == "weight") fit$outer_weights else fit$outer_loadings
  v <- cell(m, item, construct)
  if (is.null(v) && !is.null(fit$first_stage_model)) {
    m1 <- if (what == "weight") fit$first_stage_model$outer_weights else fit$first_stage_model$outer_loadings
    v <- cell(m1, item, construct)
  }
  v
}

#' Build the result document for a PLS estimation.
pls_to_result <- function(fit, model, settings) {
  idx <- pls_index(model)
  summ <- summary(fit)
  r2 <- summ$paths
  path_label <- function(from, to) paste(from, "→", to)

  overlay <- list(id = "overlay", kind = "diagram_overlay", tab = "basic",
    paths = empty_object(), moderations = empty_object(),
    constructs = empty_object(), indicators = empty_object())
  path_rows <- list()
  for (p in model$paths) {
    from <- idx$name_of[[p$from]]
    to <- idx$name_of[[p$to]]
    est <- cell(fit$path_coef, from, to)
    overlay$paths[[p$id]] <- list(estimate = est)
    path_rows[[length(path_rows) + 1L]] <- list(path_label(from, to), est)
  }
  for (m in model$moderations) {
    int_name <- pls_interaction_name(m, idx)
    to <- idx$name_of[[idx$paths[[m$path]]$to]]
    est <- cell(fit$path_coef, int_name, to)
    overlay$moderations[[m$id]] <- list(estimate = est)
    path_rows[[length(path_rows) + 1L]] <- list(path_label(int_name, to), est)
  }

  r2_rows <- list()
  for (c in model$constructs) {
    v <- cell(r2, "R^2", c$name)
    if (is.null(v)) next
    adj <- cell(r2, "AdjR^2", c$name)
    overlay$constructs[[c$id]] <- list(r2 = v, r2_adj = adj)
    r2_rows[[length(r2_rows) + 1L]] <- list(c$name, v, adj)
  }

  loading_rows <- list()
  weight_rows <- list()
  highlights <- list()
  for (c in model$constructs) {
    if (!identical(c$type, "first_order")) next
    formative <- identical(c$measurement, "formative")
    per_item <- empty_object()
    for (item in unlist(c$indicators)) {
      v <- indicator_value(fit, item, c$name, if (formative) "weight" else "loading")
      per_item[[item]] <- list(estimate = v)
      if (formative) {
        weight_rows[[length(weight_rows) + 1L]] <- list(item, c$name, v)
        next
      }
      loading_rows[[length(loading_rows) + 1L]] <- list(item, c$name, v)
      if (!is.null(v) && v < LOADING_WARN) {
        highlights[[length(highlights) + 1L]] <- list(
          row = length(loading_rows) - 1L, col = 2L,
          level = if (v < LOADING_BAD) "bad" else "warn",
          reason = list(
            code = "low_loading",
            params = list(threshold = if (v < LOADING_BAD) LOADING_BAD else LOADING_WARN)
          )
        )
      }
    }
    overlay$indicators[[c$id]] <- per_item
  }

  blocks <- list(
    overlay,
    list(id = "path_coefficients", kind = "table", tab = "basic", title_key = "basic.paths",
      columns = list(col("path", "col.path", "text"), col("coef", "col.coef", "number", 3L)),
      rows = path_rows),
    list(id = "r_squared", kind = "table", tab = "basic", title_key = "basic.r2",
      columns = list(col("construct", "col.construct", "text"), col("r2", "col.r2", "number", 3L),
        col("r2_adj", "col.r2adj", "number", 3L)),
      rows = r2_rows),
    list(id = "loadings", kind = "table", tab = "basic", title_key = "basic.loadings",
      columns = list(col("indicator", "col.indicator", "text"), col("construct", "col.construct", "text"),
        col("loading", "col.loading", "number", 3L)),
      rows = loading_rows, highlights = highlights,
      notes = list(list(code = "loading_thresholds", key = "basic.ldNote")))
  )
  if (length(weight_rows) > 0) {
    blocks[[length(blocks) + 1L]] <- list(id = "weights", kind = "table", tab = "basic",
      title_key = "basic.weights",
      columns = list(col("indicator", "col.indicator", "text"), col("construct", "col.construct", "text"),
        col("weight", "col.weight", "number", 3L)),
      rows = weight_rows)
  }
  blocks[[length(blocks) + 1L]] <- list(id = "summary", kind = "r_output", tab = "basic",
    title_key = "rout.title", command = "summary(pls_model)",
    text = paste(utils::capture.output(print(summ)), collapse = "\n"))

  list(
    format_version = 1L,
    analysis = "pls",
    engine = list(
      name = "seminr",
      version = as.character(utils::packageVersion("seminr")),
      r_version = paste(R.version$major, R.version$minor, sep = ".")
    ),
    created_at = format(Sys.time(), "%Y-%m-%dT%H:%M:%SZ", tz = "UTC"),
    settings_used = Filter(Negate(is.null), pls_settings(settings)),
    warnings = list(),
    blocks = blocks
  )
}
