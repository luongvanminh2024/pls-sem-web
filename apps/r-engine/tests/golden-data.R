# Golden checks for reading and preparing data (docs/plan.md D1, steps 1.1-1.7, 1.12 and 1.13). Base R + the
# engine's own packages. Uses tests/data/mobi.{csv,xlsx,sav} (seminr's mobi, 250 x 24).
# Run from apps/r-engine with the repo mounted, e.g.
#   docker run --rm -v "<repo>:/repo" -w /repo/apps/r-engine --entrypoint Rscript plsweb-r-engine tests/golden-data.R
# Exits 1 on the first mismatch.
source("R/load.R")
load_engine()

failures <- character(0)
check <- function(ok, what) {
  cat(if (isTRUE(ok)) "PASS " else "FAIL ", what, "\n", sep = "")
  if (!isTRUE(ok)) failures <<- c(failures, what)
}
near <- function(a, b, tol = 1e-12) isTRUE(all.equal(as.numeric(a), as.numeric(b), tolerance = tol))

data_env <- new.env()
utils::data("mobi", package = "seminr", envir = data_env)
mobi <- data_env$mobi

# 1.1: the three formats give the same table as seminr's mobi.
for (fmt in DATA_FORMATS) {
  df <- read_table_file(file.path("tests/data", paste0("mobi.", fmt)), fmt)
  check(identical(dim(df), c(250L, 24L)), sprintf("%s: 250 rows x 24 columns", fmt))
  check(identical(names(df), names(mobi)), sprintf("%s: column names", fmt))
  check(near(as.matrix(df), as.matrix(mobi)), sprintf("%s: every value equals mobi", fmt))
}

# 1.2: exactly 3 empty cells; each is filled with the mean of the other cells of its column.
csv <- readLines("tests/data/mobi.csv")
cells <- list(c(row = 3, col = 1), c(row = 10, col = 1), c(row = 7, col = 5))
for (cell in cells) {
  parts <- strsplit(csv[cell[["row"]] + 1L], ",", fixed = TRUE)[[1]]
  parts[cell[["col"]]] <- ""
  csv[cell[["row"]] + 1L] <- paste(parts, collapse = ",")
}
path <- tempfile(fileext = ".csv")
writeLines(csv, path)
df <- read_table_file(path, "csv")
check(count_imputed(df) == 3, "1.2: 3 empty cells found")
msg <- table_to_message(df)
expect1 <- mean(mobi[[1]][-c(3, 10)])
expect5 <- mean(mobi[[5]][-7])
check(near(msg$means[[1]], expect1), sprintf("1.2: mean of %s = %.6f", names(mobi)[1], expect1))
check(near(msg$means[[5]], expect5), sprintf("1.2: mean of %s = %.6f", names(mobi)[5], expect5))
filled <- impute_means(df)
check(near(filled[[1]][c(3, 10)], rep(expect1, 2)) && near(filled[[5]][7], expect5),
  "1.2: empty cells take the column mean")
check(near(filled[[2]], mobi[[2]]), "1.2: other columns unchanged")

# 1.4-1.6: edits applied in order, by row id and column name.
ops <- list(
  list(op = "set", row = "3", col = "CUEX1", value = 5),
  list(op = "delete_rows", rows = list("1", "2")),
  list(op = "add_row", row = "n1", values = list(CUEX1 = 4, CUEX2 = NULL)),
  list(op = "delete_cols", cols = list("CUSCO", "CUSA3")),
  list(op = "set", row = "999", col = "CUEX1", value = 1), # missing row: skipped
  list(op = "set", row = "4", col = "CUSCO", value = 1) # deleted column: skipped
)
out <- apply_edits(df, as.character(seq_len(nrow(df))), ops)
check(nrow(out$df) == 249 && ncol(out$df) == 22, "1.5: 250 - 2 + 1 rows, 24 - 2 columns")
check(identical(out$row_ids[1:2], c("3", "4")) && tail(out$row_ids, 1) == "n1", "1.5: row ids kept")
check(out$df$CUEX1[1] == 5, "1.4: edited cell holds the typed number")
check(out$df$CUEX1[249] == 4 && is.na(out$df$CUEX2[249]), "1.5: new row values, empty stays empty")
m <- table_to_message(out$df, out$row_ids)
cuex1 <- c(5, mobi$CUEX1[-c(1, 2, 3, 10)], 4)
check(near(m$means[[1]], mean(cuex1)), "1.4: mean recomputed after edits (one cell still empty)")
check(count_imputed(out$df) == 23, "1.5: empty cells counted: CUEX1 row 10, CUSA2 row 7, 21 in the new row")
bad <- tryCatch(apply_edits(df, as.character(seq_len(nrow(df))),
  list(list(op = "delete_cols", cols = as.list(names(df))))), error = function(e) e$code)
check(identical(bad, "no_columns_left"), "1.5: deleting every column is refused")

# 1.3: first non-number cell of a text column.
txt <- data.frame(A = c("1", "2", "hai", "4"), stringsAsFactors = FALSE)
cols <- table_columns(txt)
check(identical(cols[[1]]$first_text_row, "3") && identical(cols[[1]]$first_text_value, "hai"),
  "1.3: first text cell is row 3 'hai'")
fixed <- apply_edits(txt, as.character(1:4), list(list(op = "set", row = "3", col = "A", value = 3)))
check(is.numeric(fixed$df$A), "1.4: fixing the only text cell makes the column numeric")

# 1.7: exports hold the filled values.
csv_bytes <- export_csv(filled)
back <- utils::read.csv(text = rawToChar(csv_bytes[-(1:3)]), check.names = FALSE)
check(csv_bytes[1] == as.raw(0xef) && near(as.matrix(back), as.matrix(filled), 1e-12), "1.7: CSV equals the filled table")
xl <- tempfile(fileext = ".xlsx")
writeBin(export_xlsx(filled), xl)
back <- as.data.frame(readxl::read_excel(xl))
check(near(as.matrix(back), as.matrix(filled), 1e-12), "1.7: XLSX equals the filled table")

# 1.12: descriptive statistics. Skewness / kurtosis: Excel's SKEW and KURT help examples
# (same correction as SPSS) and SPSS's output for 1..5 (0, -1.2; SE 0.913, 2.000).
excel <- shape_stats(c(3, 4, 5, 2, 3, 4, 5, 6, 4, 7))
check(near(excel$skewness, 0.359543071, 1e-8), "1.12: skewness equals Excel SKEW example (0.359543)")
check(near(excel$kurtosis, -0.151799637, 1e-8), "1.12: kurtosis equals Excel KURT example (-0.151800)")
five <- shape_stats(1:5)
check(near(five$skewness, 0, 1e-12) && near(five$kurtosis, -1.2, 1e-12), "1.12: 1..5 gives skewness 0, kurtosis -1.2")
check(near(five$se_skewness, 0.9128709, 1e-6) && near(five$se_kurtosis, 2, 1e-12), "1.12: SPSS standard errors 0.913 and 2.000")
d <- describe_table(mobi)
cusa1 <- d[[which(names(mobi) == "CUSA1")]]
check(cusa1$n == 250 && near(cusa1$mean, mean(mobi$CUSA1)) && near(cusa1$sd, stats::sd(mobi$CUSA1)) &&
  cusa1$min == min(mobi$CUSA1) && cusa1$max == max(mobi$CUSA1), "1.12: mobi CUSA1 n, mean, SD, min, max")
demo <- data.frame(Email = c("a@x.vn", "b@y.com", NA), `Dấu thời gian` = c("7/31/2026 12:59:40", "7/31/2026 13:01:02", "8/1/2026 9:00:00"),
  Gioi = c("Nữ", "Nam", "Nữ"), Q1 = c(1, NA, 3), check.names = FALSE, stringsAsFactors = FALSE)
g <- describe_table(demo)[[3]]
check(g$kind == "category" && g$n == 3 && g$levels[[1]]$value == "Nữ" && g$levels[[1]]$count == 2 &&
  near(g$levels[[1]]$percent, 200 / 3), "1.12: category counts and percent")
q <- describe_table(demo)[[4]]
check(q$n == 2 && q$missing == 1 && near(q$mean, 2), "1.12: empty cells left out of the statistics")
hints <- vapply(table_columns(demo), function(c) c$hint %||% "", character(1))
check(identical(hints, c("email", "time", "", "")), "1.12: e-mail and timestamp columns are marked")

# 1.13: renaming keeps the values, survives new rows, skips a reworded question, refuses clashes.
src <- data.frame(`Tôi hài lòng` = c(1, 2), `Tôi sẽ quay lại` = c(3, 4), check.names = FALSE)
ops <- list(list(op = "rename", renames = list(list(from = "Tôi hài lòng", to = "CUSA1"),
  list(from = "Tôi sẽ quay lại", to = "CUSL1"))), list(op = "set", row = "2", col = "CUSA1", value = 5))
out <- apply_edits(src, c("1", "2"), ops)$df
check(identical(names(out), c("CUSA1", "CUSL1")) && out$CUSA1[[2]] == 5, "1.13: columns renamed, later edits use the code")
more <- rbind(src, data.frame(`Tôi hài lòng` = 6, `Tôi sẽ quay lại` = 7, check.names = FALSE))
out <- apply_edits(more, c("1", "2", "3"), ops)$df
check(identical(names(out), c("CUSA1", "CUSL1")) && identical(out$CUSA1, c(1, 5, 6)), "1.13: codes and edits kept after new answers")
reworded <- stats::setNames(src, c("Tôi rất hài lòng", "Tôi sẽ quay lại"))
out <- apply_edits(reworded, c("1", "2"), ops)$df
check(identical(names(out), c("Tôi rất hài lòng", "CUSL1")), "1.13: a reworded question is left with its own name")
clash <- tryCatch(apply_edits(src, c("1", "2"), list(list(op = "rename", renames = list(list(from = "Tôi hài lòng",
  to = "Tôi sẽ quay lại"))))), plsweb_error = function(e) e$code)
check(identical(clash, "duplicate_column_name"), "1.13: two columns with one name is refused")

if (length(failures)) {
  cat(length(failures), "check(s) failed\n")
  quit(status = 1)
}
cat("All data checks passed\n")
