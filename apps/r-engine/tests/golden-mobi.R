# Golden-number test for the PLS engine on the seminr mobi example (run early, before D0.18,
# because a wrong number is the hardest bug to notice). Base R only: no extra package.
# Checks:
#   1. the 9 path coefficients equal the reviewed values below (checked by hand in D0.6);
#   2. path coefficients and R² equal a plain seminr run of the same model (scripts/reference-mobi.R).
# Run from apps/r-engine with the repo mounted, e.g.
#   docker run --rm -v "<repo>:/repo" -w /repo/apps/r-engine --entrypoint Rscript plsweb-r-engine tests/golden-mobi.R
# Exits 1 on the first mismatch.
source("R/load.R")
load_engine()
suppressPackageStartupMessages(library(seminr))

golden <- c(
  "Image -> Expectation" = 0.506476, "Image -> Satisfaction" = 0.445074, "Image -> Loyalty" = 0.194022,
  "Expectation -> Value" = 0.358642, "Expectation -> Satisfaction" = 0.167172,
  "Value -> Satisfaction" = 0.322519, "Satisfaction -> Complaints" = 0.529272,
  "Satisfaction -> Loyalty" = 0.488235, "Complaints -> Loyalty" = 0.065713
)

failures <- character(0)
check <- function(ok, what) {
  cat(if (ok) "PASS " else "FAIL ", what, "\n", sep = "")
  if (!ok) failures <<- c(failures, what)
}

doc <- jsonlite::fromJSON("../../packages/schemas/examples/mobi.plsweb", simplifyVector = FALSE)
data_env <- new.env()
utils::data("mobi", package = "seminr", envir = data_env)
result <- run_analysis("pls", doc$model, data_env$mobi, doc$run_settings)
block <- function(id) Filter(function(b) identical(b$id, id), result$blocks)[[1]]

paths <- block("path_coefficients")$rows
engine <- stats::setNames(
  vapply(paths, function(r) as.numeric(r[[2]]), numeric(1)),
  vapply(paths, function(r) gsub(" → ", " -> ", r[[1]]), character(1))
)
check(setequal(names(engine), names(golden)), "engine returns the 9 mobi paths")
for (p in names(golden)) {
  check(isTRUE(abs(engine[[p]] - golden[[p]]) < 1e-5), sprintf("%-30s %.6f (golden %.6f)", p, engine[[p]], golden[[p]]))
}

# Plain seminr, written as in scripts/reference-mobi.R.
mm <- constructs(
  composite("Image", multi_items("IMAG", 1:5)), composite("Expectation", multi_items("CUEX", 1:3)),
  composite("Value", multi_items("PERV", 1:2)), composite("Satisfaction", multi_items("CUSA", 1:3)),
  composite("Complaints", single_item("CUSCO")), composite("Loyalty", multi_items("CUSL", 1:3))
)
sm <- relationships(
  paths(from = "Image", to = c("Expectation", "Satisfaction", "Loyalty")),
  paths(from = "Expectation", to = c("Value", "Satisfaction")),
  paths(from = "Value", to = "Satisfaction"),
  paths(from = "Satisfaction", to = c("Complaints", "Loyalty")),
  paths(from = "Complaints", to = "Loyalty")
)
ref <- suppressMessages(estimate_pls(data = data_env$mobi, measurement_model = mm, structural_model = sm))
for (p in names(golden)) {
  ends <- strsplit(p, " -> ", fixed = TRUE)[[1]]
  check(isTRUE(abs(engine[[p]] - ref$path_coef[ends[1], ends[2]]) < 1e-10), paste("same as plain seminr:", p))
}

r2 <- block("r_squared")$rows
for (r in r2) {
  construct <- as.character(r[[1]])
  check(isTRUE(abs(as.numeric(r[[2]]) - ref$rSquared["Rsq", construct]) < 1e-10),
    paste("R squared same as plain seminr:", construct))
}

if (length(failures)) {
  cat(length(failures), "check(s) failed\n")
  quit(status = 1)
}
cat("All golden checks passed\n")
