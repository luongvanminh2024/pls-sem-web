"""The one place that picks adapters from configuration (dev/plan.md, section 7a).

Filled in D0.11 (`AUTH_BACKEND`, `STORAGE_BACKEND`, `R_BACKEND`). Services receive adapters
from here instead of importing providers, so tests can swap in fakes.
"""
