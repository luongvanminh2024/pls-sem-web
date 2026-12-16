# PLS plug-in, part 1: check a model (model.schema.json `model`) against the data
# and translate it into seminr measurement and structural models.
# Mapping (packages/schemas/README.md): reflective -> seminr composite with mode_A,
# formative -> composite with mode_B, higher_order -> higher_composite, two-stage method,
# moderation -> an interaction term of the path's source and the moderator, plus a path from
# "source*moderator" to the path's target.

PLS_DEFAULT_SETTINGS <- list(
  bootstrap_samples = 2000L, seed = 123L, significance_level = 0.05,
  test_type = "two_tailed", inner_weights = "path_weighting",
  max_iterations = 300L, stop_criterion = 7L, missing_value = NULL
)

#' Fill missing run settings with defaults (same defaults as model.schema.json).
pls_settings <- function(settings) {
  out <- PLS_DEFAULT_SETTINGS
  for (k in names(settings)) out[k] <- list(settings[[k]])
  out
}

#' Lookup tables between construct ids (used by the web app) and names (used by seminr).
pls_index <- function(model) {
  ids <- vapply(model$constructs, `[[`, "", "id")
  names_ <- vapply(model$constructs, `[[`, "", "name")
  list(
    by_id = stats::setNames(model$constructs, ids),
    name_of = stats::setNames(names_, ids),
    paths = stats::setNames(model$paths, vapply(model$paths, `[[`, "", "id"))
  )
}

#' Seminr name of the interaction construct created for a moderation.
pls_interaction_name <- function(moderation, idx) {
  iv <- idx$name_of[[idx$paths[[moderation$path]]$from]]
  paste(iv, idx$name_of[[moderation$moderator]], sep = "*")
}

problem <- function(code, message, ...) list(code = code, message = message, params = list(...))

#' Check the model against the data before estimating.
#'
#' Covers what the JSON Schema cannot: data columns, numeric data, connectivity,
#' loops, and options seminr does not support. Schema-level checks run in Django.
#' @return List of problems (code, message, params); empty when the model can run.
pls_validate <- function(model, data) {
  out <- list()
  add <- function(p) out[[length(out) + 1L]] <<- p # nolint: assignment_linter.
  ids <- vapply(model$constructs, `[[`, "", "id")
  names_ <- vapply(model$constructs, `[[`, "", "name")
  for (n in unique(names_[duplicated(names_)])) {
    add(problem("duplicate_name", sprintf("Construct name '%s' is used twice", n), name = n))
  }
  for (n in names_[grepl("*", names_, fixed = TRUE)]) {
    add(problem("invalid_name", sprintf("Construct name '%s' must not contain '*'", n), name = n))
  }
  if (length(model$paths) == 0) add(problem("no_paths", "The model has no structural paths"))
  connected <- character(0)
  for (p in model$paths) {
    for (end in c(p$from, p$to)) {
      if (!end %in% ids) {
        msg <- sprintf("Path '%s' uses unknown construct '%s'", p$id, end)
        add(problem("unknown_construct", msg, id = end))
      }
    }
    connected <- c(connected, p$from, p$to)
  }
  path_ids <- vapply(model$paths, `[[`, "", "id")
  for (m in model$moderations) {
    if (!m$path %in% path_ids) {
      msg <- sprintf("Moderation '%s' targets unknown path '%s'", m$id, m$path)
      add(problem("unknown_path", msg, id = m$path))
    }
    connected <- c(connected, m$moderator)
  }
  for (c in model$constructs) {
    if (identical(c$type, "first_order")) {
      items <- unlist(c$indicators)
      for (i in setdiff(items, names(data))) {
        msg <- sprintf("Column '%s' of construct '%s' is not in the data", i, c$name)
        add(problem("missing_column", msg, column = i, construct = c$name))
      }
      for (i in intersect(items, names(data))) {
        if (!is.numeric(data[[i]])) {
          add(problem("non_numeric_column", sprintf("Column '%s' is not numeric", i), column = i))
        }
      }
    } else {
      if (identical(c$hoc_method, "repeated_indicators")) {
        msg <- "Repeated indicators for higher-order constructs is not supported by seminr"
        add(problem("unsupported_option", msg, construct = c$name))
      }
      connected <- c(connected, unlist(c$dimensions))
    }
  }
  if (pls_has_cycle(ids, model$paths)) {
    add(problem("cycle", "The structural model has a loop; PLS needs a recursive model"))
  }
  for (c in model$constructs) {
    if (!c$id %in% connected) {
      msg <- sprintf("Construct '%s' is not connected", c$name)
      add(problem("isolated_construct", msg, construct = c$name))
    }
  }
  out
}

#' TRUE if the directed graph of paths has a loop (depth-first search).
pls_has_cycle <- function(ids, paths) {
  nxt <- lapply(stats::setNames(ids, ids), function(id) {
    unlist(lapply(paths, function(p) if (identical(p$from, id)) p$to))
  })
  state <- stats::setNames(integer(length(ids)), ids) # 0 new, 1 visiting, 2 done
  visit <- function(n) {
    if (is.null(nxt[[n]]) && !n %in% ids) return(FALSE)
    if (state[[n]] == 1L) return(TRUE)
    if (state[[n]] == 2L) return(FALSE)
    state[[n]] <<- 1L # nolint: assignment_linter.
    for (m in nxt[[n]]) if (m %in% ids && visit(m)) return(TRUE)
    state[[n]] <<- 2L # nolint: assignment_linter.
    FALSE
  }
  any(vapply(ids, visit, logical(1)))
}

#' Build seminr measurement and structural models from the shared model format.
#'
#' @return list(measurement = <seminr measurement model>, structural = <seminr structural model>)
pls_build_seminr <- function(model) {
  idx <- pls_index(model)
  weights_of <- function(c) if (identical(c$measurement, "formative")) seminr::mode_B else seminr::mode_A
  method_of <- function(m) {
    switch(m %||% "two_stage",
      two_stage = seminr::two_stage,
      product_indicator = seminr::product_indicator,
      orthogonal = seminr::orthogonal
    )
  }
  measurement <- lapply(model$constructs, function(c) {
    if (identical(c$type, "higher_order")) {
      dims <- unname(idx$name_of[unlist(c$dimensions)])
      return(seminr::higher_composite(c$name, dims, method = seminr::two_stage, weights = weights_of(c)))
    }
    items <- unlist(c$indicators)
    if (length(items) == 1) items <- seminr::single_item(items)
    seminr::composite(c$name, items, weights = weights_of(c))
  })
  interactions <- lapply(model$moderations, function(m) {
    iv <- idx$name_of[[idx$paths[[m$path]]$from]]
    seminr::interaction_term(iv = iv, moderator = idx$name_of[[m$moderator]], method = method_of(m$method))
  })
  paths <- lapply(model$paths, function(p) seminr::paths(from = idx$name_of[[p$from]], to = idx$name_of[[p$to]]))
  paths <- c(paths, lapply(model$moderations, function(m) {
    seminr::paths(from = pls_interaction_name(m, idx), to = idx$name_of[[idx$paths[[m$path]]$to]])
  }))
  list(
    measurement = do.call(seminr::constructs, c(measurement, interactions)),
    structural = do.call(seminr::relationships, paths)
  )
}
