# Sources every engine file in dependency order. Used by main.R and by scripts/.
# Call with the r-engine folder as working directory.

load_engine <- function(root = ".") {
  r_dir <- file.path(root, "R")
  core_files <- c("errors.R", "registry.R", "security.R", "io.R", "data.R", "jobs.R")
  for (f in core_files) source(file.path(r_dir, f), local = globalenv())
  plugin_files <- list.files(file.path(r_dir, "analyses"), pattern = "\\.R$", recursive = TRUE, full.names = TRUE)
  for (f in sort(plugin_files)) source(f, local = globalenv())
  invisible(list_analyses())
}
