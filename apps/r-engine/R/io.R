# Input download and output upload through pre-signed URLs (no keys needed).
# These are the engine's only outbound calls (dev/plan.md, section 6).

IO_ATTEMPTS <- 3L
IO_CONNECT_TIMEOUT_S <- 5L
IO_TIMEOUT_S <- 60L

#' Run f() up to IO_ATTEMPTS times with growing, jittered waits.
with_retry <- function(f, what) {
  last <- NULL
  for (i in seq_len(IO_ATTEMPTS)) {
    out <- tryCatch(f(), error = function(e) e)
    if (!inherits(out, "error")) return(out)
    last <- out
    if (i < IO_ATTEMPTS) Sys.sleep(0.5 * 2^(i - 1) + stats::runif(1, 0, 0.3))
  }
  stop(sprintf("%s failed after %d attempts: %s", what, IO_ATTEMPTS, conditionMessage(last)), call. = FALSE)
}

#' HTTP PUT of a UTF-8 JSON string to a pre-signed URL.
put_json <- function(url, json_text) {
  body <- charToRaw(enc2utf8(json_text))
  with_retry(function() {
    h <- curl::new_handle(
      customrequest = "PUT", postfields = body, postfieldsize = length(body),
      connecttimeout = IO_CONNECT_TIMEOUT_S, timeout = IO_TIMEOUT_S
    )
    curl::handle_setheaders(h, "Content-Type" = "application/json")
    res <- curl::curl_fetch_memory(url, handle = h)
    if (res$status_code >= 300) stop(sprintf("HTTP %d", res$status_code), call. = FALSE)
    invisible(TRUE)
  }, "upload")
}

#' Serialise an R list to the JSON text the engine writes everywhere.
to_json_text <- function(x) {
  as.character(jsonlite::toJSON(x, auto_unbox = TRUE, digits = NA, null = "null", na = "null"))
}

#' Load the input data of a job_request as a data.frame.
read_input <- function(input) {
  if (identical(input$kind, "sample")) {
    env <- new.env()
    ok <- tryCatch(utils::data(list = input$sample_name, package = "seminr", envir = env), warning = function(w) NULL)
    if (is.null(ok) || !exists(input$sample_name, envir = env)) {
      plsweb_abort("unknown_sample", sprintf("Unknown sample '%s'", input$sample_name), list(name = input$sample_name))
    }
    return(get(input$sample_name, envir = env))
  }
  fmt <- input$file_format %||% ""
  if (!identical(fmt, "csv")) {
    plsweb_abort("unsupported_format", sprintf("File format '%s' is not supported yet", fmt), list(format = fmt))
  }
  path <- tempfile(fileext = ".csv")
  on.exit(unlink(path), add = TRUE)
  tryCatch(
    with_retry(function() {
      h <- curl::new_handle(connecttimeout = IO_CONNECT_TIMEOUT_S, timeout = IO_TIMEOUT_S, failonerror = TRUE)
      curl::curl_download(input$url, path, handle = h, quiet = TRUE)
    }, "download"),
    error = function(e) plsweb_abort("input_download_failed", conditionMessage(e))
  )
  if (!is.null(input$sha256) && !identical(sha256_hex(readBin(path, "raw", file.size(path))), input$sha256)) {
    plsweb_abort("input_checksum_mismatch", "Downloaded file does not match the expected sha256")
  }
  na <- c("", "NA", if (!is.null(input$missing_value)) as.character(input$missing_value))
  utils::read.csv(path, check.names = FALSE, na.strings = na, encoding = "UTF-8")
}
