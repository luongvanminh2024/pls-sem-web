# Lint the engine code with lintr (.lintr); exits 1 when anything is found. Used by CI (D0.14).
# Run inside the engine image so lintr sees the same R and packages:
#   docker run --rm --user root --entrypoint Rscript -v "$PWD:/src" -w /src plsweb-r-engine scripts/lint.R
if (!requireNamespace("lintr", quietly = TRUE)) install.packages("lintr", quiet = TRUE)
lints <- lintr::lint_dir("R")
print(lints)
cat(sprintf("%d lint(s)\n", length(lints)))
quit(status = if (length(lints) > 0) 1L else 0L)
