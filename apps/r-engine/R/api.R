# Plumber routes for the R engine. Keep this file thin: routes only check the request,
# hand the work to a mirai worker and shape the response (dev/plan.md, sections 2.1 and 6).
# Settings (ENGINE_*, HMAC secret, worker count) are prepared in main.R.

# In-flight job ids of this process. Only used for 409/429 answers while a call is open;
# nothing survives the call (the engine is stateless between requests).
.inflight <- new.env(parent = emptyenv())
inflight_ids <- function() ls(.inflight)

#* Verify the HMAC signature of every /v1/ request.
#* @filter hmac
function(req, res) {
  if (startsWith(req$PATH_INFO, "/v1/")) {
    reason <- verify_request(req, ENGINE_HMAC_SECRET)
    if (!is.null(reason)) {
      message(sprintf("%s rejected %s %s: %s", now_iso(), req$REQUEST_METHOD, req$PATH_INFO, reason))
      res$status <- 401L
      return(list(error = list(code = "unauthorized")))
    }
  }
  plumber::forward()
}

#' Liveness check (no HMAC signature required).
#'
#' Returns "ok" plus versions and current load, so callers can confirm which build runs.
#' @get /health
#' @serializer unboxedJSON
function() {
  list(
    status = "ok",
    engine_version = ENGINE_VERSION,
    r_version = paste(R.version$major, R.version$minor, sep = "."),
    seminr_version = as.character(utils::packageVersion("seminr")),
    workers = ENGINE_WORKERS,
    running = length(inflight_ids())
  )
}

#' Parse and minimally check a job_request body; full schema checks happen in Django.
parse_job_request <- function(req) {
  body <- tryCatch(jsonlite::fromJSON(rawToChar(req$bodyRaw %||% raw(0)), simplifyVector = FALSE),
    error = function(e) NULL
  )
  ok <- is.list(body) && identical(body$message, "job_request") &&
    is.character(body$job_id) && grepl("^[0-9a-fA-F-]{36}$", body$job_id) &&
    is.character(body$analysis) && is.list(body$model) && is.list(body$input) &&
    is.character(body$output$progress_url) && is.character(body$output$result_url)
  if (ok) body else NULL
}

#' Run fn(args) in a mirai worker with 409/429 accounting; returns a promise.
dispatch <- function(key, res, expr_fn, on_failure) {
  if (exists(key, envir = .inflight)) {
    res$status <- 409L
    return(list(error = list(code = "already_running")))
  }
  if (length(inflight_ids()) >= ENGINE_WORKERS) {
    res$status <- 429L
    return(list(error = list(code = "busy"), workers = ENGINE_WORKERS))
  }
  assign(key, TRUE, envir = .inflight)
  done <- function() if (exists(key, envir = .inflight)) rm(list = key, envir = .inflight)
  promises::then(
    promises::as.promise(expr_fn()),
    onFulfilled = function(value) {
      done()
      value
    },
    onRejected = function(err) {
      done()
      on_failure(err)
    }
  )
}

#' Run one job end to end and return its final job_status (stateless).
#' @post /v1/run
#' @serializer unboxedJSON
function(req, res) {
  job <- parse_job_request(req)
  if (is.null(job)) {
    res$status <- 400L
    return(list(error = list(code = "invalid_request")))
  }
  dispatch(job$job_id, res,
    expr_fn = function() {
      mirai::mirai(execute_job(job, timeout_s, backend),
        job = job, timeout_s = ENGINE_JOB_TIMEOUT_S, backend = ENGINE_BACKEND_NAME
      )
    },
    on_failure = function(err) {
      # The worker died (e.g. out of memory): report it the same way a job error is reported.
      status <- list(message = "job_status", job_id = job$job_id, status = "error", stage = "worker",
        error = list(code = "internal", message = paste("Worker failed:", conditionMessage(err))),
        updated_at = now_iso(), finished_at = now_iso())
      tryCatch(put_json(job$output$progress_url, to_json_text(status)), error = function(e) NULL)
      status
    }
  )
}

#' Parse and minimally check a read_data_request (data.schema.json).
parse_read_request <- function(req) {
  body <- tryCatch(jsonlite::fromJSON(rawToChar(req$bodyRaw %||% raw(0)), simplifyVector = FALSE),
    error = function(e) NULL
  )
  ok <- is.list(body) && identical(body$message, "read_data_request") &&
    is.character(body$request_id) && grepl("^[0-9a-fA-F-]{36}$", body$request_id) &&
    is.character(body$input$url) && is.character(body$input$file_format) &&
    is.character(body$output$data_url)
  if (ok) body else NULL
}

#' Read an uploaded data file (.csv, .xlsx, .sav): write the full table, answer with a summary.
#' @post /v1/read-data
#' @serializer unboxedJSON
function(req, res) {
  rd <- parse_read_request(req)
  if (is.null(rd)) {
    res$status <- 400L
    return(list(error = list(code = "invalid_request")))
  }
  dispatch(rd$request_id, res,
    expr_fn = function() {
      mirai::mirai(read_data(rd, timeout_s), rd = rd, timeout_s = ENGINE_JOB_TIMEOUT_S)
    },
    on_failure = function(err) {
      list(message = "read_data_status", request_id = rd$request_id, status = "error",
        error = list(code = "internal", message = paste("Worker failed:", conditionMessage(err))))
    }
  )
}

parse_prepare_request <- function(req) {
  body <- tryCatch(jsonlite::fromJSON(rawToChar(req$bodyRaw %||% raw(0)), simplifyVector = FALSE),
    error = function(e) NULL
  )
  ok <- is.list(body) && identical(body$message, "prepare_data_request") &&
    is.character(body$request_id) && grepl("^[0-9a-fA-F-]{36}$", body$request_id) &&
    is.character(body$input$data_url) && is.character(body$output$data_url) &&
    (is.null(body$edits$ops) || is.list(body$edits$ops))
  if (ok) body else NULL
}

#' Apply the user's edits to a table R read before: write the edited table and its CSV/XLSX.
#' @post /v1/prepare-data
#' @serializer unboxedJSON
function(req, res) {
  pd <- parse_prepare_request(req)
  if (is.null(pd)) {
    res$status <- 400L
    return(list(error = list(code = "invalid_request")))
  }
  dispatch(pd$request_id, res,
    expr_fn = function() {
      mirai::mirai(prepare_data(pd, timeout_s), pd = pd, timeout_s = ENGINE_JOB_TIMEOUT_S)
    },
    on_failure = function(err) {
      list(message = "prepare_data_status", request_id = pd$request_id, status = "error",
        error = list(code = "internal", message = paste("Worker failed:", conditionMessage(err))))
    }
  )
}

#' Benchmark mobi PLS + bootstrap (only when BENCH_ENABLED=true).
#' @post /v1/bench
#' @serializer unboxedJSON
function(req, res) {
  if (!ENGINE_BENCH_ENABLED) {
    res$status <- 404L
    return(list(error = list(code = "not_found")))
  }
  body <- tryCatch(jsonlite::fromJSON(rawToChar(req$bodyRaw %||% raw(0))), error = function(e) list())
  n <- as.integer(body$bootstrap_samples %||% 2000L)
  if (is.na(n) || n < 10L || n > 10000L) {
    res$status <- 400L
    return(list(error = list(code = "invalid_request", message = "bootstrap_samples must be 10..10000")))
  }
  dispatch("bench", res,
    expr_fn = function() {
      mirai::mirai(run_bench(n, seed, cores),
        n = n, seed = as.integer(body$seed %||% 123L), cores = ENGINE_SEMINR_CORES
      )
    },
    on_failure = function(err) list(error = list(code = "internal", message = conditionMessage(err)))
  )
}
