# Reference run of the seminr mobi model, written exactly as in plain seminr.
# Paste this into RStudio (install.packages("seminr") first) and compare the path
# coefficients with scripts/run-example.R on packages/schemas/examples/mobi.plsweb.
library(seminr)

mobi_mm <- constructs(
  composite("Image",        multi_items("IMAG", 1:5), weights = mode_A),
  composite("Expectation",  multi_items("CUEX", 1:3), weights = mode_A),
  composite("Value",        multi_items("PERV", 1:2), weights = mode_A),
  composite("Satisfaction", multi_items("CUSA", 1:3), weights = mode_A),
  composite("Complaints",   single_item("CUSCO"),     weights = mode_A),
  composite("Loyalty",      multi_items("CUSL", 1:3), weights = mode_A)
)

mobi_sm <- relationships(
  paths(from = "Image",        to = c("Expectation", "Satisfaction", "Loyalty")),
  paths(from = "Expectation",  to = c("Value", "Satisfaction")),
  paths(from = "Value",        to = "Satisfaction"),
  paths(from = "Satisfaction", to = c("Complaints", "Loyalty")),
  paths(from = "Complaints",   to = "Loyalty")
)

pls_model <- estimate_pls(data = mobi, measurement_model = mobi_mm, structural_model = mobi_sm)
print(round(pls_model$path_coef, 3))
summary(pls_model)$paths
