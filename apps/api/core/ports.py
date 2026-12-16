"""Ports: the interfaces adapters implement (dev/plan.md, section 5.3).

Services depend on these, never on a concrete provider. Adapters arrive in D0.11.
"""

from abc import ABC, abstractmethod
from dataclasses import dataclass
from typing import Any


@dataclass(frozen=True)
class AuthUser:
    """The caller, as proved by a verified token."""

    user_id: str
    email: str | None = None


class AuthVerifier(ABC):
    """Checks a login token and returns who is calling."""

    @abstractmethod
    def verify(self, token: str) -> AuthUser:
        """Return the user for a valid token, or raise."""


class ObjectStorage(ABC):
    """File storage reached only through short-lived signed links."""

    @abstractmethod
    def presign_get(self, key: str, expires_s: int) -> str:
        """Return a time-limited download link."""

    @abstractmethod
    def presign_put(self, key: str, expires_s: int) -> str:
        """Return a time-limited upload link for exactly one key."""

    @abstractmethod
    def read_json(self, key: str) -> dict[str, Any] | None:
        """Read a small JSON object (progress.json), or None when it does not exist."""

    @abstractmethod
    def delete(self, key: str) -> None:
        """Delete one object."""


class ComputeClient(ABC):
    """Sends jobs to the R engine."""

    @abstractmethod
    def run(self, job_request: dict[str, Any]) -> dict[str, Any]:
        """POST /v1/run and return the final job_status."""

    @abstractmethod
    def health(self) -> bool:
        """Return True when the engine answers /health."""


class ErrorReporter(ABC):
    """Records errors for administrators (Sentry, app_errors table)."""

    @abstractmethod
    def report(self, code: str, message: str, context: dict[str, Any]) -> None:
        """Record one error. Must never include survey data."""
