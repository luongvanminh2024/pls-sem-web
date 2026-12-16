# Entry point: reads settings from environment variables and starts the plumber server.
# Run from apps/r-engine with: Rscript R/main.R   (the Docker image does this by default)

ENGINE_VERSION <- "0.1.0"

# Render and most hosts pass the port in PORT; default to 8000 for local runs.
port <- as.integer(Sys.getenv("PORT", "8000"))
host <- Sys.getenv("HOST", "0.0.0.0")

# Load seminr once at start-up so a broken install fails fast instead of on the first job.
suppressPackageStartupMessages(library(seminr))

# Load error helpers, the analysis registry and every plug-in under R/analyses/.
source("R/load.R")
analyses <- load_engine()
message("Analyses registered: ", paste(analyses, collapse = ", "))

router <- plumber::pr("R/api.R", envir = environment())
message(sprintf("R engine %s listening on %s:%d", ENGINE_VERSION, host, port))
plumber::pr_run(router, host = host, port = port, docs = FALSE, quiet = TRUE)
