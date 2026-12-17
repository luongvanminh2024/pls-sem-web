"""HttpRClient: one R engine reached over HTTP with HMAC signatures (dev/plan.md section 6).

Signature (same as apps/r-engine/R/security.R): HMAC-SHA256 over
"<unix ts>\\n<METHOD>\\n<path>\\n<sha256 hex of body>", headers X-Plsweb-Timestamp / -Signature.

Before handing over a job it checks /health with a short timeout, so a sleeping or dead engine
fails fast (ComputeUnavailableError) instead of holding Django. Once a job is handed over it is
never resent here: a slow answer becomes ComputeTimeoutError and the caller reads progress.json.
"""

import hashlib
import hmac
import json
import logging
import threading
import time
import urllib.error
import urllib.request
from collections.abc import Callable
from typing import Any
from urllib.parse import urlsplit

from core.ports import (
    ComputeBusyError,
    ComputeClient,
    ComputeRejectedError,
    ComputeTimeoutError,
    ComputeUnavailableError,
)

logger = logging.getLogger(__name__)

# Reading a file takes seconds; this only bounds a stuck call (Vercel allows 300 s in total).
READ_DATA_TIMEOUT_S = 120


def sign(secret: str, ts: str, method: str, path: str, body: bytes) -> str:
    """Hex HMAC-SHA256 signature shared with the R engine."""
    payload = '\n'.join([ts, method, path, hashlib.sha256(body).hexdigest()])
    return hmac.new(secret.encode(), payload.encode(), hashlib.sha256).hexdigest()


class CircuitBreaker:
    """After `threshold` failures within `window_s`, refuse calls for `open_s` seconds."""

    def __init__(self, threshold: int = 3, window_s: float = 60, open_s: float = 60) -> None:
        self.threshold = threshold
        self.window_s = window_s
        self.open_s = open_s
        self._failures: list[float] = []
        self._open_until = 0.0
        self._lock = threading.Lock()

    def allow(self) -> bool:
        """True when a call may go out now."""
        with self._lock:
            return time.monotonic() >= self._open_until

    def success(self) -> None:
        """Forget earlier failures."""
        with self._lock:
            self._failures.clear()

    def failure(self) -> None:
        """Count one failure; open the breaker when there are too many."""
        now = time.monotonic()
        with self._lock:
            self._failures = [t for t in self._failures if now - t < self.window_s] + [now]
            if len(self._failures) >= self.threshold:
                self._open_until = now + self.open_s
                self._failures.clear()
                logger.warning('R circuit breaker open for %ss', self.open_s)


def _is_timeout(err: BaseException) -> bool:
    reason = getattr(err, 'reason', err)
    return isinstance(reason, TimeoutError) or 'timed out' in str(reason)


class HttpRClient(ComputeClient):
    """ComputeClient for one R engine URL."""

    def __init__(  # noqa: PLR0913
        self,
        *,
        name: str,
        base_url: str,
        secret: str,
        connect_timeout_s: float = 5,
        run_timeout_s: float = 295,
        health_retries: int = 1,
        breaker: CircuitBreaker | None = None,
    ) -> None:
        if len(secret) < 32:
            msg = 'HMAC_SECRET must be at least 32 characters'
            raise ValueError(msg)
        self.name = name
        self.base_url = base_url.rstrip('/')
        self._secret = secret
        self.connect_timeout_s = connect_timeout_s
        self.run_timeout_s = run_timeout_s
        self.health_retries = health_retries
        self.breaker = breaker or CircuitBreaker()

    def health(self) -> bool:
        """True when GET /health answers ok within the connect timeout."""
        try:
            with urllib.request.urlopen(  # noqa: S310 (URL from settings)
                self.base_url + '/health', timeout=self.connect_timeout_s
            ) as res:
                return bool(json.loads(res.read()).get('status') == 'ok')
        except (OSError, ValueError):
            return False

    def _ensure_reachable(self) -> None:
        if not self.breaker.allow():
            msg = f'{self.name}: circuit breaker open'
            raise ComputeUnavailableError(msg)
        for attempt in range(self.health_retries + 1):
            if self.health():
                return
            if attempt < self.health_retries:
                time.sleep(0.5)
        self.breaker.failure()
        msg = f'{self.name}: R engine not reachable (asleep, starting or down)'
        raise ComputeUnavailableError(msg)

    def post(self, path: str, payload: dict[str, Any], timeout_s: float) -> dict[str, Any]:
        """Signed POST; maps HTTP and network failures to Compute errors."""
        body = json.dumps(payload, separators=(',', ':')).encode()
        url = self.base_url + path
        ts = str(int(time.time()))
        req = urllib.request.Request(  # noqa: S310 (URL from settings)
            url,
            data=body,
            method='POST',
            headers={
                'Content-Type': 'application/json',
                'X-Plsweb-Timestamp': ts,
                'X-Plsweb-Signature': sign(self._secret, ts, 'POST', urlsplit(url).path, body),
            },
        )
        try:
            with urllib.request.urlopen(req, timeout=timeout_s) as res:  # noqa: S310
                data: dict[str, Any] = json.loads(res.read())
        except urllib.error.HTTPError as err:
            if err.code == 429:
                raise ComputeBusyError(f'{self.name}: busy') from err
            if err.code == 504:
                raise ComputeTimeoutError(f'{self.name}: platform timeout (504)') from err
            if 400 <= err.code < 500:
                raise ComputeRejectedError(err.code, _error_code(err)) from err
            self.breaker.failure()
            raise ComputeUnavailableError(f'{self.name}: HTTP {err.code}') from err
        except (urllib.error.URLError, TimeoutError, ConnectionError) as err:
            if _is_timeout(err):
                raise ComputeTimeoutError(f'{self.name}: no answer in {timeout_s}s') from err
            self.breaker.failure()
            raise ComputeUnavailableError(f'{self.name}: connection lost ({err})') from err
        self.breaker.success()
        return data

    def run(
        self, job_request: dict[str, Any], on_attempt: Callable[[str], None] | None = None
    ) -> dict[str, Any]:
        """Check the engine is up, then hand the job over and wait for the final status."""
        self._ensure_reachable()
        if on_attempt:
            on_attempt(self.name)
        return self.post('/v1/run', job_request, self.run_timeout_s)

    def read_data(self, request: dict[str, Any]) -> dict[str, Any]:
        """Check the engine is up, then have it read one uploaded file (a few seconds)."""
        self._ensure_reachable()
        return self.post('/v1/read-data', request, READ_DATA_TIMEOUT_S)

    def prepare_data(self, request: dict[str, Any]) -> dict[str, Any]:
        """Check the engine is up, then have it apply the user's edits to a table."""
        self._ensure_reachable()
        return self.post('/v1/prepare-data', request, READ_DATA_TIMEOUT_S)


def _error_code(err: urllib.error.HTTPError) -> str:
    try:
        return str(json.loads(err.read())['error']['code'])
    except (ValueError, KeyError, TypeError):
        return 'unknown'
