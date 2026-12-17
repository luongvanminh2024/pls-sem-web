# Data of an uploaded file (docs/plan.md D1): reading .csv/.xlsx/.sav into one plain table (1.1),
# column means for empty cells (1.2), the first non-number of a text column (1.3), applying the
# user's edits (1.4-1.6) and exporting the edited table (1.7). Used by POST /v1/read-data,
# POST /v1/prepare-data and by jobs, so every place reads and fills data the same way.
# Never logs cell values.

DATA_FORMATS <- c("csv", "xlsx", "sav")

#' Download a pre-signed URL to a temporary file and return its path.
download_input <- function(url, format) {
  path <- tempfile(fileext = paste0(".", format))
  tryCatch(
    with_retry(function() {
      h <- curl::new_handle(connecttimeout = IO_CONNECT_TIMEOUT_S, timeout = IO_TIMEOUT_S, failonerror = TRUE)
      curl::curl_download(url, path, handle = h, quiet = TRUE)
    }, "download"),
    error = function(e) plsweb_abort("input_download_failed", conditionMessage(e))
  )
  path
}

#' Turn text cells into numbers when every non-empty cell is a number
#' (accepts a decimal comma, e.g. "3,5", as written by Vietnamese or European spreadsheets).
as_number_if_possible <- function(x) {
  if (!is.character(x)) return(x)
  s <- trimws(x)
  s[s == ""] <- NA_character_
  filled <- !is.na(s)
  if (!any(filled)) return(as.numeric(s))
  num <- suppressWarnings(as.numeric(s))
  if (all(!is.na(num[filled]))) return(num)
  num <- suppressWarnings(as.numeric(sub(",", ".", s, fixed = TRUE)))
  if (all(!is.na(num[filled]))) return(num)
  x
}

#' The separator of a CSV file: the most common of , ; and tab on its first line.
csv_separator <- function(path) {
  first <- readLines(path, n = 1L, warn = FALSE, encoding = "UTF-8")
  if (length(first) == 0L) return(",")
  counts <- vapply(c(",", ";", "\t"), function(s) lengths(regmatches(first, gregexpr(s, first, fixed = TRUE))),
    integer(1))
  names(counts)[which.max(counts)]
}

read_csv_file <- function(path, missing) {
  utils::read.csv(path, sep = csv_separator(path), check.names = FALSE, colClasses = "character",
    na.strings = missing, fileEncoding = "UTF-8-BOM", strip.white = TRUE)
}

read_xlsx_file <- function(path, missing) {
  df <- readxl::read_excel(path, sheet = 1L, na = missing, .name_repair = "minimal")
  df <- as.data.frame(df, check.names = FALSE, stringsAsFactors = FALSE)
  # Dates and times (e.g. a Forms timestamp column) become text, like in the CSV export.
  for (j in seq_along(df)) if (inherits(df[[j]], c("POSIXt", "Date"))) df[[j]] <- format(df[[j]])
  df
}

read_sav_file <- function(path, missing) {
  df <- haven::read_sav(path, user_na = FALSE)
  df <- haven::zap_labels(haven::zap_meta(df))
  df <- as.data.frame(df, check.names = FALSE, stringsAsFactors = FALSE)
  if (length(missing) > 2L) {
    for (j in seq_along(df)) df[[j]][as.character(df[[j]]) %in% missing[-(1:2)]] <- NA
  }
  df
}

#' Read a data file into a data.frame with unique column names; columns are numeric or character.
read_table_file <- function(path, format, missing_value = NULL) {
  if (!format %in% DATA_FORMATS) {
    plsweb_abort("unsupported_format", sprintf("File format '%s' is not supported", format), list(format = format))
  }
  missing <- c("", "NA", if (!is.null(missing_value)) as.character(missing_value))
  df <- tryCatch(
    switch(format,
      csv = read_csv_file(path, missing),
      xlsx = read_xlsx_file(path, missing),
      sav = read_sav_file(path, missing)
    ),
    error = function(e) plsweb_abort("file_unreadable", conditionMessage(e), list(format = format))
  )
  if (ncol(df) == 0L || nrow(df) == 0L) {
    plsweb_abort("file_empty", "The file has no rows or no columns", list(format = format))
  }
  nm <- trimws(names(df))
  blank <- is.na(nm) | nm == ""
  nm[blank] <- paste0("V", which(blank))
  names(df) <- make.unique(nm, sep = "_")
  for (j in seq_along(df)) {
    x <- df[[j]]
    if (is.logical(x)) x <- as.numeric(x)
    if (is.factor(x)) x <- as.character(x)
    df[[j]] <- as_number_if_possible(x)
  }
  df
}

#' Row of the first cell of a text column that is not a number (NA if none), for message 1.3.
first_text_cell <- function(x) {
  s <- trimws(as.character(x))
  num <- suppressWarnings(as.numeric(sub(",", ".", s, fixed = TRUE)))
  bad <- which(!is.na(s) & s != "" & is.na(num))
  if (length(bad)) bad[[1L]] else NA_integer_
}

#' Column list of a table: name and type ("numeric" or "text"); a text column also names its
#' first non-number cell (row id and the value, cut to 40 characters) so the screen can point at it.
table_columns <- function(df, row_ids = as.character(seq_len(nrow(df)))) {
  lapply(names(df), function(n) {
    x <- df[[n]]
    if (is.numeric(x)) return(list(name = n, type = "numeric"))
    col <- list(name = n, type = "text")
    i <- first_text_cell(x)
    if (!is.na(i)) {
      col$first_text_row <- row_ids[[i]]
      col$first_text_value <- substr(trimws(x[[i]]), 1L, 40L)
    }
    col
  })
}

#' Mean of each numeric column over its filled cells (NA for text or completely empty columns).
#' Empty cells of a numeric column are filled with this value (step 1.2, mean replacement).
column_means <- function(df) {
  unname(lapply(df, function(x) {
    if (!is.numeric(x)) return(NA_real_)
    ok <- x[is.finite(x)]
    if (length(ok)) mean(ok) else NA_real_
  }))
}

#' Fill the empty cells of numeric columns with the column mean (what analyses and exports use).
impute_means <- function(df) {
  means <- column_means(df)
  for (j in seq_along(df)) {
    x <- df[[j]]
    if (is.numeric(x) && !is.na(means[[j]])) {
      x[!is.finite(x)] <- means[[j]]
      df[[j]] <- x
    }
  }
  df
}

#' Number of empty cells in numeric columns that a mean fills.
count_imputed <- function(df) {
  means <- column_means(df)
  sum(vapply(seq_along(df), function(j) {
    x <- df[[j]]
    if (is.numeric(x) && !is.na(means[[j]])) sum(!is.finite(x)) else 0L
  }, numeric(1)))
}

#' The data_table message (data.schema.json): column-major values, null for empty cells, a stable
#' id per row (source rows "1".."n", rows the user added "n1", "n2"...) and the column means.
table_to_message <- function(df, row_ids = as.character(seq_len(nrow(df)))) {
  list(
    message = "data_table",
    n_rows = nrow(df),
    n_cols = ncol(df),
    columns = table_columns(df, row_ids),
    row_ids = as.list(row_ids),
    means = column_means(df),
    values = unname(lapply(df, function(x) {
      if (is.numeric(x)) x[!is.finite(x)] <- NA
      as.list(x)
    }))
  )
}

#' Back from a data_table message to list(df, row_ids).
message_to_table <- function(msg) {
  cols <- vapply(msg$columns, function(c) c$name, character(1))
  df <- as.data.frame(stats::setNames(lapply(seq_along(cols), function(j) {
    v <- msg$values[[j]]
    if (identical(msg$columns[[j]]$type, "numeric")) {
      vapply(v, function(z) if (is.null(z)) NA_real_ else as.numeric(z), numeric(1))
    } else {
      vapply(v, function(z) if (is.null(z)) NA_character_ else as.character(z), character(1))
    }
  }), cols), check.names = FALSE, stringsAsFactors = FALSE)
  row_ids <- if (is.null(msg$row_ids)) as.character(seq_len(nrow(df))) else
    vapply(msg$row_ids, as.character, character(1))
  list(df = df, row_ids = row_ids)
}

#' Put one value (number or NULL = empty) into a cell, keeping the column's kind.
set_cell <- function(df, i, col, value) {
  x <- df[[col]]
  x[[i]] <- if (is.null(value)) NA else if (is.numeric(x)) as.numeric(value) else format(value, digits = 15)
  df[[col]] <- x
  df
}

#' Apply the user's edits in order (data.schema.json edit_op). Edits that point at a row or a
#' column that no longer exists (e.g. after fetching new data from a link) are skipped.
apply_edits <- function(df, row_ids, ops) {
  for (op in ops) {
    kind <- op$op %||% ""
    if (kind == "set") {
      i <- match(op$row, row_ids)
      if (!is.na(i) && isTRUE(op$col %in% names(df))) df <- set_cell(df, i, op$col, op$value)
    } else if (kind == "delete_rows") {
      keep <- !row_ids %in% vapply(op$rows, as.character, character(1))
      df <- df[keep, , drop = FALSE]
      row_ids <- row_ids[keep]
    } else if (kind == "add_row") {
      if (!op$row %in% row_ids) {
        df[nrow(df) + 1L, ] <- NA
        row_ids <- c(row_ids, op$row)
        for (col in intersect(names(op$values), names(df))) df <- set_cell(df, nrow(df), col, op$values[[col]])
      }
    } else if (kind == "delete_cols") {
      df <- df[, setdiff(names(df), vapply(op$cols, as.character, character(1))), drop = FALSE]
    } else {
      plsweb_abort("invalid_edit", sprintf("Unknown edit '%s'", kind), list(op = kind))
    }
  }
  if (ncol(df) == 0L) plsweb_abort("no_columns_left", "Every column was deleted")
  if (nrow(df) == 0L) plsweb_abort("no_rows_left", "Every row was deleted")
  rownames(df) <- NULL
  # A text column whose last non-number was corrected becomes numeric again.
  for (j in seq_along(df)) if (is.character(df[[j]])) df[[j]] <- as_number_if_possible(df[[j]])
  list(df = df, row_ids = row_ids)
}

#' The edited table as CSV bytes (UTF-8 with BOM so Excel shows Vietnamese correctly).
export_csv <- function(df) {
  path <- tempfile(fileext = ".csv")
  on.exit(unlink(path))
  utils::write.csv(df, path, row.names = FALSE, na = "", fileEncoding = "UTF-8")
  c(as.raw(c(0xef, 0xbb, 0xbf)), readBin(path, "raw", file.info(path)$size))
}

#' The edited table as XLSX bytes (one sheet named "data").
export_xlsx <- function(df) {
  path <- tempfile(fileext = ".xlsx")
  on.exit(unlink(path))
  writexl::write_xlsx(list(data = df), path)
  readBin(path, "raw", file.info(path)$size)
}

#' Download a data_table JSON from a pre-signed URL and check it is the one Django expects.
fetch_table_message <- function(url, sha256) {
  text <- tryCatch(
    with_retry(function() {
      h <- curl::new_handle(connecttimeout = IO_CONNECT_TIMEOUT_S, timeout = IO_TIMEOUT_S, failonerror = TRUE)
      rawToChar(curl::curl_fetch_memory(url, handle = h)$content)
    }, "download"),
    error = function(e) plsweb_abort("input_download_failed", conditionMessage(e))
  )
  Encoding(text) <- "UTF-8"
  if (!is.null(sha256) && !identical(sha256_hex(text), sha256)) {
    plsweb_abort("input_checksum_mismatch", "The table is not the expected one")
  }
  jsonlite::fromJSON(text, simplifyVector = FALSE)
}

#' Handle one prepare_data_request: source table + edits -> edited table, CSV and XLSX exports.
prepare_data <- function(req, timeout_s) {
  id <- req$request_id
  outcome <- tryCatch(
    {
      setTimeLimit(elapsed = timeout_s, transient = TRUE)
      on.exit(setTimeLimit(elapsed = Inf), add = TRUE)
      src <- message_to_table(fetch_table_message(req$input$data_url, req$input$sha256))
      out <- apply_edits(src$df, src$row_ids, req$edits$ops %||% list())
      df <- out$df
      text <- to_json_text(table_to_message(df, out$row_ids))
      filled <- impute_means(df)
      tryCatch(
        {
          put_json(req$output$data_url, text)
          if (!is.null(req$output$csv_url)) put_bytes(req$output$csv_url, export_csv(filled), "text/csv")
          if (!is.null(req$output$xlsx_url)) {
            put_bytes(req$output$xlsx_url, export_xlsx(filled),
              "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
          }
        },
        error = function(e) plsweb_abort("result_upload_failed", conditionMessage(e))
      )
      log_job(id, "prepare_data", sprintf("rows=%d cols=%d edits=%d", nrow(df), ncol(df), length(req$edits$ops)))
      list(message = "prepare_data_status", request_id = id, status = "done",
        n_rows = nrow(df), n_cols = ncol(df), columns = table_columns(df, out$row_ids),
        n_imputed = count_imputed(df), sha256 = sha256_hex(text))
    },
    error = function(e) {
      err <- as_job_error(e)
      if (grepl("elapsed time limit", conditionMessage(e), fixed = TRUE)) {
        err <- list(code = "timeout", message = sprintf("Preparing exceeded %d s", timeout_s),
          params = list(seconds = timeout_s))
      }
      log_job(id, "prepare_data", sprintf("error code=%s message=%s", err$code, err$message))
      list(message = "prepare_data_status", request_id = id, status = "error", error = err)
    }
  )
  setTimeLimit(elapsed = Inf)
  outcome
}

#' Handle one read_data_request: download, read, write the data_table, answer with a summary.
read_data <- function(req, timeout_s) {
  id <- req$request_id
  outcome <- tryCatch(
    {
      setTimeLimit(elapsed = timeout_s, transient = TRUE)
      on.exit(setTimeLimit(elapsed = Inf), add = TRUE)
      path <- download_input(req$input$url, req$input$file_format)
      on.exit(unlink(path), add = TRUE)
      df <- read_table_file(path, req$input$file_format, req$input$missing_value)
      text <- to_json_text(table_to_message(df))
      tryCatch(put_json(req$output$data_url, text),
        error = function(e) plsweb_abort("result_upload_failed", conditionMessage(e))
      )
      log_job(id, "read_data", sprintf("rows=%d cols=%d", nrow(df), ncol(df)))
      list(message = "read_data_status", request_id = id, status = "done",
        n_rows = nrow(df), n_cols = ncol(df), columns = table_columns(df),
        n_imputed = count_imputed(df), sha256 = sha256_hex(text))
    },
    error = function(e) {
      err <- as_job_error(e)
      if (grepl("elapsed time limit", conditionMessage(e), fixed = TRUE)) {
        err <- list(code = "timeout", message = sprintf("Reading exceeded %d s", timeout_s),
          params = list(seconds = timeout_s))
      }
      log_job(id, "read_data", sprintf("error code=%s message=%s", err$code, err$message))
      list(message = "read_data_status", request_id = id, status = "error", error = err)
    }
  )
  setTimeLimit(elapsed = Inf)
  outcome
}
