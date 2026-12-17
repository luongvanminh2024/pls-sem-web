"""FallbackRClient: Vercel first, Render when Vercel cannot take the job (dev/plan.md 5c, D0.11b).

- Jobs expected to run longer than Vercel's 300 s limit (more bootstrap samples than
  `max_primary_bootstrap`) go straight to the secondary engine.
- Otherwise the primary is tried; if it is unreachable, busy (429) or its breaker is open, the
  same job (same job_id, same storage paths) goes to the secondary. R overwrites the same files,
  so a job never produces two different results.
- A job already handed over (ComputeTimeoutError) is not resent here: the caller decides after
  reading progress.json, so the job never runs twice at the same time.
"""

import logging
from collections.abc import Callable
from typing import Any

from core.ports import ComputeBusyError, ComputeClient, ComputeUnavailableError

logger = logging.getLogger(__name__)


def bootstrap_samples(job_request: dict[str, Any]) -> int:
    """Bootstrap samples asked for by a job request (0 when none)."""
    value = (job_request.get('run_settings') or {}).get('bootstrap_samples', 0)
    return int(value) if isinstance(value, int | float) else 0


class FallbackRClient(ComputeClient):
    """ComputeClient that wraps a primary and a secondary engine."""

    def __init__(
        self, primary: ComputeClient, secondary: ComputeClient, *, max_primary_bootstrap: int
    ) -> None:
        self.primary = primary
        self.secondary = secondary
        self.max_primary_bootstrap = max_primary_bootstrap
        self.name = f'{primary.name}+{secondary.name}'

    def run(
        self, job_request: dict[str, Any], on_attempt: Callable[[str], None] | None = None
    ) -> dict[str, Any]:
        """Run on the primary when it fits and answers, else on the secondary."""
        if bootstrap_samples(job_request) > self.max_primary_bootstrap:
            logger.info(
                'job %s: long job, straight to %s', job_request.get('job_id'), self.secondary.name
            )
            return self.secondary.run(job_request, on_attempt)
        try:
            return self.primary.run(job_request, on_attempt)
        except (ComputeUnavailableError, ComputeBusyError) as err:
            logger.warning(
                'job %s: %s failed (%s), sending to %s',
                job_request.get('job_id'),
                self.primary.name,
                err,
                self.secondary.name,
            )
            return self.secondary.run(job_request, on_attempt)

    def read_data(self, request: dict[str, Any]) -> dict[str, Any]:
        """Read a file on the primary, or on the secondary when the primary cannot take it."""
        try:
            return self.primary.read_data(request)
        except (ComputeUnavailableError, ComputeBusyError) as err:
            logger.warning(
                'read %s: %s failed (%s), sending to %s',
                request.get('request_id'),
                self.primary.name,
                err,
                self.secondary.name,
            )
            return self.secondary.read_data(request)

    def prepare_data(self, request: dict[str, Any]) -> dict[str, Any]:
        """Apply edits on the primary, or on the secondary when the primary cannot take it."""
        try:
            return self.primary.prepare_data(request)
        except (ComputeUnavailableError, ComputeBusyError) as err:
            logger.warning(
                'prepare %s: %s failed (%s), sending to %s',
                request.get('request_id'),
                self.primary.name,
                err,
                self.secondary.name,
            )
            return self.secondary.prepare_data(request)

    def health(self) -> bool:
        """True when at least one engine answers."""
        return self.primary.health() or self.secondary.health()
