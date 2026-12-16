# One job, start to finish, inside a mirai worker (stateless: nothing is kept after it returns).
# Writes job_status JSON to progress_url as it goes and the result to result_url,
# then returns the final job_status. Every log line carries the job_id (plan section 12.1).

#' Current time in the ISO 8601 form used by the schemas.
now_iso <- function() format(Sys.time(), "%Y-%m-%dT%H:%M:%SZ", tz = "UTC")

#' One log line on stderr: timestamp, job id, stage, message. Never logs survey data.
log_job <- function(job_id, stage, msg) {
  message(sprintf("%s job=%s stage=%s %s", now_iso(), job_id, stage, msg))
}

#' Execute a job_request. Never throws: failures become a job_status with status "error".
#'
#' @param req Parsed job_request (lists).
#' @param timeout_s Hard limit for the whole job in seconds.
#' @param backend Name of this deployment, copied into job_status (e.g. "render").
#' @return job_status list (also the last content written to progress.json).
execute_job <- function(req, timeout_s, backend = "") {
  job_id <- req$job_id
  started <- now_iso()
  status <- function(state, progress, stage, extra = list()) {
    s <- c(list(message = "job_status", job_id = job_id, status = state, progress = progress, stage = stage,
      started_at = started, updated_at = now_iso()), extra)
    if (nzchar(backend)) s$backend <- backend
    s
  }
  report <- function(progress, stage) {
    log_job(job_id, stage, sprintf("progress=%d", progress))
    # A lost progress update must not fail the job; the final status is written again below.
    tryCatch(put_json(req$output$progress_url, to_json_text(status("running", progress, stage))),
      error = function(e) log_job(job_id, stage, paste("progress upload failed:", conditionMessage(e)))
    )
  }
  stage <- "download"
  outcome <- tryCatch(
    {
      setTimeLimit(elapsed = timeout_s, transient = TRUE)
      on.exit(setTimeLimit(elapsed = Inf), add = TRUE)
      report(0L, stage)
      data <- read_input(req$input)
      stage <- "estimate"
      report(10L, stage)
      debug_delay()
      result <- run_analysis(req$analysis, req$model, data, req$run_settings %||% list())
      stage <- "upload"
      report(90L, stage)
      result_text <- to_json_text(result)
      tryCatch(put_json(req$output$result_url, result_text),
        error = function(e) plsweb_abort("result_upload_failed", conditionMessage(e))
      )
      status("done", 100L, stage, list(sha256 = sha256_hex(result_text), finished_at = now_iso()))
    },
    error = function(e) {
      err <- as_job_error(e)
      if (grepl("elapsed time limit", conditionMessage(e), fixed = TRUE)) {
        err <- list(
          code = "timeout", message = sprintf("Job exceeded %d s", timeout_s),
          params = list(seconds = timeout_s)
        )
      }
      log_job(job_id, stage, sprintf("error code=%s message=%s", err$code, err$message))
      status("error", NULL, stage, list(error = err, finished_at = now_iso()))
    }
  )
  setTimeLimit(elapsed = Inf)
  tryCatch(put_json(req$output$progress_url, to_json_text(Filter(Negate(is.null), outcome))),
    error = function(e) log_job(job_id, "final", paste("final status upload failed:", conditionMessage(e)))
  )
  log_job(job_id, "final", sprintf("status=%s", outcome$status))
  Filter(Negate(is.null), outcome)
}

#' Development only: pause a job for DEBUG_DELAY_S seconds (default 0) so failure drills (D0.12b)
#' can stop R in the middle of a job. Never set it on Vercel, Render or the host.
debug_delay <- function() {
  delay <- suppressWarnings(as.numeric(Sys.getenv("DEBUG_DELAY_S", "0")))
  if (!is.na(delay) && delay > 0) Sys.sleep(min(delay, 120))
}

#' Benchmark: mobi PLS + bootstrap, for D0.7b and D0.17 (enabled with BENCH_ENABLED=true).
#'
#' @return Timing (seconds) and peak memory (MB) of this worker process.
run_bench <- function(bootstrap_samples, seed = 123L, cores = 1L) {
  env <- new.env()
  utils::data("mobi", package = "seminr", envir = env)
  doc <- jsonlite::fromJSON(BENCH_MODEL_JSON, simplifyVector = FALSE)
  t0 <- Sys.time()
  spec <- pls_build_seminr(doc$model)
  fit <- suppressMessages(seminr::estimate_pls(env$mobi, spec$measurement, spec$structural))
  t1 <- Sys.time()
  boot <- suppressMessages(seminr::bootstrap_model(fit, nboot = bootstrap_samples, cores = cores, seed = seed))
  t2 <- Sys.time()
  hwm <- tryCatch(
    {
      line <- grep("^VmHWM", readLines("/proc/self/status"), value = TRUE)
      as.numeric(gsub("[^0-9]", "", line)) / 1024
    },
    error = function(e) NA_real_)
  list(
    bootstrap_samples = bootstrap_samples, cores = cores, n_rows = nrow(env$mobi),
    estimate_s = round(as.numeric(difftime(t1, t0, units = "secs")), 2),
    bootstrap_s = round(as.numeric(difftime(t2, t1, units = "secs")), 2),
    total_s = round(as.numeric(difftime(t2, t0, units = "secs")), 2),
    peak_memory_mb = round(hwm, 1),
    boot_ok = inherits(boot, "boot_seminr_model")
  )
}

# The mobi model used by the benchmark (same as packages/schemas/examples/mobi.plsweb).
# nolint start: line_length_linter.
BENCH_MODEL_JSON <- '{"model":{"constructs":[
 {"id":"Image","name":"Image","type":"first_order","measurement":"reflective","indicators":["IMAG1","IMAG2","IMAG3","IMAG4","IMAG5"]},
 {"id":"Expectation","name":"Expectation","type":"first_order","measurement":"reflective","indicators":["CUEX1","CUEX2","CUEX3"]},
 {"id":"Value","name":"Value","type":"first_order","measurement":"reflective","indicators":["PERV1","PERV2"]},
 {"id":"Satisfaction","name":"Satisfaction","type":"first_order","measurement":"reflective","indicators":["CUSA1","CUSA2","CUSA3"]},
 {"id":"Complaints","name":"Complaints","type":"first_order","measurement":"reflective","indicators":["CUSCO"]},
 {"id":"Loyalty","name":"Loyalty","type":"first_order","measurement":"reflective","indicators":["CUSL1","CUSL2","CUSL3"]}],
 "paths":[{"id":"a","from":"Image","to":"Expectation"},{"id":"b","from":"Image","to":"Satisfaction"},
 {"id":"c","from":"Image","to":"Loyalty"},{"id":"d","from":"Expectation","to":"Value"},
 {"id":"e","from":"Expectation","to":"Satisfaction"},{"id":"f","from":"Value","to":"Satisfaction"},
 {"id":"g","from":"Satisfaction","to":"Complaints"},{"id":"h","from":"Satisfaction","to":"Loyalty"},
 {"id":"i","from":"Complaints","to":"Loyalty"}],"moderations":[]}}'
# nolint end
