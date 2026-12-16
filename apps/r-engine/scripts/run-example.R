# Runs an analysis plug-in on a .plsweb file with a built-in sample dataset and writes
# the result JSON. Used to check D0.6 by hand (no HTTP, no storage). From apps/r-engine:
#   Rscript scripts/run-example.R <model.plsweb> <out.json> [analysis]
# Example (PowerShell, from the repo root):
#   docker run --rm -v "${PWD}:/repo" -w /repo/apps/r-engine plsweb-r-engine `
#     Rscript scripts/run-example.R ../../packages/schemas/examples/mobi.plsweb out/result-mobi.json
args <- commandArgs(trailingOnly = TRUE)
if (length(args) < 2) stop("Usage: Rscript scripts/run-example.R <model.plsweb> <out.json> [analysis]")
source("R/load.R")
load_engine()

doc <- jsonlite::fromJSON(args[[1]], simplifyVector = FALSE)
sample_name <- doc$data$source$sample_name %||% "mobi"
data_env <- new.env()
utils::data(list = sample_name, package = "seminr", envir = data_env)
data <- get(sample_name, envir = data_env)

result <- run_analysis(if (length(args) >= 3) args[[3]] else "pls", doc$model, data, doc$run_settings)
dir.create(dirname(args[[2]]), showWarnings = FALSE, recursive = TRUE)
writeLines(jsonlite::toJSON(result, auto_unbox = TRUE, digits = NA, null = "null", na = "null", pretty = TRUE),
  args[[2]], useBytes = TRUE)

overlay <- result$blocks[[1]]
cat("Path coefficients (", doc$name, "):\n", sep = "")
for (b in result$blocks) if (identical(b$id, "path_coefficients")) {
  for (r in b$rows) cat(sprintf("  %-40s %8.3f\n", r[[1]], r[[2]]))
}
cat("Result written to", args[[2]], "\n")
