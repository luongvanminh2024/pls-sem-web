"""Ports: the interfaces adapters implement (dev/plan.md, section 5.3).

Services depend on these, never on a concrete provider. Adapters are picked in core.container.
"""

from abc import ABC, abstractmethod
from collections.abc import Callable
from dataclasses import dataclass
from typing import Any


@dataclass(frozen=True)
class AuthUser:
    """The caller, as proved by a verified token."""

    user_id: str
    email: str | None = None
    role: str = 'user'


class AuthError(Exception):
    """The token is missing, invalid or expired."""


class AuthVerifier(ABC):
    """Checks a login token and returns who is calling."""

    @abstractmethod
    def verify(self, token: str) -> AuthUser:
        """Return the user for a valid token, or raise AuthError."""


class ObjectStorage(ABC):
    """File storage reached only through short-lived signed links.

    `public=True` makes a link for the browser; `public=False` a link for services inside the
    platform (Django itself, the R engine). Locally these are different host names.
    """

    @abstractmethod
    def presign_get(self, key: str, expires_s: int, *, public: bool = False) -> str:
        """Return a time-limited download link."""

    @abstractmethod
    def presign_put(self, key: str, expires_s: int, *, public: bool = False) -> str:
        """Return a time-limited upload link for exactly one key."""

    @abstractmethod
    def read_json(self, key: str) -> dict[str, Any] | None:
        """Read a small JSON object (progress.json), or None when it does not exist."""

    @abstractmethod
    def read_bytes(self, key: str) -> bytes | None:
        """Read an object, or None when it does not exist."""

    @abstractmethod
    def write_bytes(self, key: str, data: bytes, content_type: str) -> None:
        """Store one object (e.g. a file Django fetched from a link)."""

    @abstractmethod
    def size(self, key: str) -> int | None:
        """Size in bytes, or None when the object does not exist."""

    @abstractmethod
    def delete(self, key: str) -> None:
        """Delete one object (no error when it is already gone)."""


class ComputeError(Exception):
    """The R engine could not take or finish the request."""


class ComputeUnavailableError(ComputeError):
    """No answer: asleep, starting, down, timed out, or the circuit breaker is open."""


class ComputeTimeoutError(ComputeError):
    """The job was handed over but no answer came in time; R may still be working on it.

    Do not resend at once: read progress.json first (dev/plan.md section 12a).
    """


class ComputeBusyError(ComputeError):
    """HTTP 429: all R workers are busy."""


class ComputeRejectedError(ComputeError):
    """HTTP 4xx other than 429: the request itself is wrong (bad signature, bad body)."""

    def __init__(self, status: int, code: str) -> None:
        super().__init__(f'R refused the request: HTTP {status} {code}')
        self.status = status
        self.code = code


class ComputeClient(ABC):
    """Sends jobs to the R engine."""

    name: str = 'compute'

    @abstractmethod
    def run(
        self, job_request: dict[str, Any], on_attempt: Callable[[str], None] | None = None
    ) -> dict[str, Any]:
        """POST /v1/run and return the final job_status, or raise a ComputeError.

        `on_attempt(backend_name)` is called right before the job is handed to an engine,
        so the caller can record where it runs (jobs.backend).
        """

    def read_data(self, request: dict[str, Any]) -> dict[str, Any]:
        """POST /v1/read-data (data.schema.json) and return the read_data_status."""
        msg = f'{self.name} cannot read data files'
        raise ComputeUnavailableError(msg)

    def prepare_data(self, request: dict[str, Any]) -> dict[str, Any]:
        """POST /v1/prepare-data (data.schema.json) and return the prepare_data_status."""
        msg = f'{self.name} cannot prepare data'
        raise ComputeUnavailableError(msg)

    @abstractmethod
    def health(self) -> bool:
        """Return True when the engine answers /health."""


class ErrorReporter(ABC):
    """Records errors for administrators (Sentry, app_errors table)."""

    @abstractmethod
    def report(  # noqa: PLR0913
        self,
        *,
        source: str,
        code: str,
        message: str = '',
        job_id: str | None = None,
        user_id: str | None = None,
        context: dict[str, Any] | None = None,
    ) -> None:
        """Record one error. Must never include survey data."""
