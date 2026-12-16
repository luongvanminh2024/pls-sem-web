# Entry point: reads settings from environment variables, starts the mirai workers and
# the plumber server. Run from apps/r-engine with: Rscript R/main.R (the Docker default).

ENGINE_VERSION <- "0.2.0"

env_int <- function(name, default) {
  v <- suppressWarnings(as.integer(Sys.getenv(name, as.character(default))))
  if (is.na(v) || v < 1L) default else v
}

port <- env_int("PORT", 8000L)
host <- Sys.getenv("HOST", "0.0.0.0")
ENGINE_WORKERS <- env_int("R_WORKERS", 1L)
ENGINE_SEMINR_CORES <- env_int("SEMINR_CORES", 1L)
ENGINE_JOB_TIMEOUT_S <- env_int("JOB_TIMEOUT_S", 600L)
ENGINE_BACKEND_NAME <- Sys.getenv("R_BACKEND_NAME", "")
ENGINE_BENCH_ENABLED <- identical(tolower(Sys.getenv("BENCH_ENABLED", "false")), "true")

# Load seminr once at start-up so a broken install fails fast instead of on the first job.
suppressPackageStartupMessages(library(seminr))

# Load error helpers, signing, I/O, jobs, the registry and every plug-in under R/analyses/.
source("R/load.R")
analyses <- load_engine()
ENGINE_HMAC_SECRET <- hmac_secret() # stops here if HMAC_SECRET is missing or too short

# Workers: each job runs in its own background R process, so /health stays responsive.
# output = TRUE keeps worker log lines (with job ids) in the container log.
mirai::daemons(n = ENGINE_WORKERS, output = TRUE)
invisible(mirai::everywhere(
  {
    setwd(dir)
    suppressPackageStartupMessages(library(seminr))
    source("R/load.R")
    load_engine()
  },
  dir = getwd()
))

router <- plumber::pr("R/api.R", envir = environment())
message(sprintf(
  "R engine %s on %s:%d, workers=%d, timeout=%ds, analyses=%s, bench=%s",
  ENGINE_VERSION, host, port, ENGINE_WORKERS, ENGINE_JOB_TIMEOUT_S,
  paste(analyses, collapse = ","), ENGINE_BENCH_ENABLED
))
plumber::pr_run(router, host = host, port = port, docs = FALSE, quiet = TRUE)
