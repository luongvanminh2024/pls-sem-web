# Golden-number test for the PLS engine on the seminr mobi example (run early, before D0.18,
# because a wrong number is the hardest bug to notice). Base R only: no extra package.
# Checks:
#   1. the 9 path coefficients equal the reviewed values below (checked by hand in D0.6);
#   2. path coefficients and R² equal a plain seminr run of the same model (scripts/reference-mobi.R);
#   3. (step 3.1) adjusted R², the 17 outer loadings and the diagram numbers equal plain seminr, a
#      few loadings equal reviewed values, and a job reading the data as a prepared table (input
#      kind "table", what the web app sends for an upload) gives the same numbers.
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

for (r in r2) {
  construct <- as.character(r[[1]])
  check(isTRUE(abs(as.numeric(r[[3]]) - ref$rSquared["AdjRsq", construct]) < 1e-10),
    paste("adjusted R squared same as plain seminr:", construct))
}

# Step 3.1: outer loadings (tab 1 table and the numbers on the measurement arrows).
golden_loadings <- c(IMAG1 = 0.745287, IMAG2 = 0.598907, CUEX1 = 0.764122, CUSL2 = 0.202050, CUSCO = 1)
loads <- block("loadings")$rows
check(length(loads) == 17L, "engine returns the 17 mobi loadings")
overlay <- block("overlay")
for (r in loads) {
  item <- as.character(r[[1]])
  construct <- as.character(r[[2]])
  v <- as.numeric(r[[3]])
  check(isTRUE(abs(v - ref$outer_loadings[item, construct]) < 1e-10),
    paste("loading same as plain seminr:", item))
  check(isTRUE(abs(overlay$indicators[[construct]][[item]]$estimate - v) < 1e-12),
    paste("diagram loading same as table:", item))
  if (item %in% names(golden_loadings)) {
    check(isTRUE(abs(v - golden_loadings[[item]]) < 1e-5),
      sprintf("%-30s %.6f (golden %.6f)", paste("loading", item), v, golden_loadings[[item]]))
  }
}
flags <- vapply(block("loadings")$highlights, function(h) paste(h$row, h$level), character(1))
check(identical(sort(flags), sort(c("1 warn", "2 warn", "6 warn", "7 warn", "15 bad"))),
  "loadings < 0.708 flagged warn, < 0.40 flagged bad")
for (p in doc$model$paths) {
  check(isTRUE(abs(overlay$paths[[p$id]]$estimate - ref$path_coef[p$from, p$to]) < 1e-10),
    paste("diagram path same as plain seminr:", p$id))
}

# Step 3.1: the same job with the data as a prepared table (data.json of an upload).
msg_text <- to_json_text(table_to_message(data_env$mobi))
msg_file <- tempfile(fileext = ".json")
writeBin(charToRaw(enc2utf8(msg_text)), msg_file)
tbl <- read_input(list(kind = "table", url = paste0("file://", msg_file), sha256 = sha256_hex(msg_text)))
via_table <- run_analysis("pls", doc$model, tbl, doc$run_settings)
tbl_paths <- Filter(function(b) identical(b$id, "path_coefficients"), via_table$blocks)[[1]]$rows
check(isTRUE(all.equal(
  vapply(tbl_paths, function(r) as.numeric(r[[2]]), numeric(1)),
  unname(engine), tolerance = 1e-12
)), "prepared-table input gives the same path coefficients")
bad_sha <- tryCatch(read_input(list(kind = "table", url = paste0("file://", msg_file), sha256 = strrep("0", 64))),
  plsweb_error = function(e) "rejected", error = function(e) conditionMessage(e))
check(identical(bad_sha, "rejected"), "prepared-table input with a wrong checksum is rejected")

if (length(failures)) {
  cat(length(failures), "check(s) failed\n")
  quit(status = 1)
}
cat("All golden checks passed\n")
