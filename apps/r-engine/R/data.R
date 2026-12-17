# Reading an uploaded data file (.csv, .xlsx, .sav) into one plain table (step D1 / 1.1).
# Used by POST /v1/read-data (preview + full table for the browser) and by jobs that analyse
# an uploaded file, so both read a file the same way. Never logs cell values.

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
  df <- haven::zap_labels(haven::zap_formats(df))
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

#' Column list of a table: name and type ("numeric" or "text").
table_columns <- function(df) {
  lapply(names(df), function(n) list(name = n, type = if (is.numeric(df[[n]])) "numeric" else "text"))
}

#' The data_table message (data.schema.json): column-major values, null for empty cells.
table_to_message <- function(df) {
  list(
    message = "data_table",
    n_rows = nrow(df),
    n_cols = ncol(df),
    columns = table_columns(df),
    values = unname(lapply(df, function(x) {
      if (is.numeric(x)) x[!is.finite(x)] <- NA
      as.list(x)
    }))
  )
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
        n_rows = nrow(df), n_cols = ncol(df), columns = table_columns(df), sha256 = sha256_hex(text))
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
