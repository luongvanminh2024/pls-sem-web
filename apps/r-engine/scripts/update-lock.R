# Installs the packages listed in DESCRIPTION (Imports) from the image's pinned
# repository and writes renv.lock. Called by scripts/update-lock.sh inside Docker.
install.packages("renv", quiet = TRUE)
desc <- read.dcf("DESCRIPTION", fields = "Imports")[[1]]
deps <- trimws(strsplit(gsub("\\s+", " ", desc), ",")[[1]])
deps <- sub("\\s*\\(.*\\)$", "", deps)
install.packages(deps, quiet = TRUE)
missing <- deps[!vapply(deps, requireNamespace, logical(1), quietly = TRUE)]
if (length(missing) > 0) stop("Failed to install: ", paste(missing, collapse = ", "))
renv::snapshot(lockfile = "renv.lock", type = "explicit", prompt = FALSE)
cat("renv.lock written for:", paste(deps, collapse = ", "), "\n")
