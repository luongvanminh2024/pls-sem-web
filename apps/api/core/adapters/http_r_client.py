"""HttpRClient: one R engine reached over HTTP with HMAC signatures (dev/plan.md section 6).

Signature (same as apps/r-engine/R/security.R): HMAC-SHA256 over
"<unix ts>\\n<METHOD>\\n<path>\\n<sha256 hex of body>", headers X-Plsweb-Timestamp / -Signature.
Includes a connect timeout, short retries for connection failures, and a circuit breaker.
"""

import hashlib
import hmac
import json
import logging
import threading
import time
import urllib.error
import urllib.request
from typing import Any
from urllib.parse import urlsplit

from core.ports import (
    ComputeBusyError,
    ComputeClient,
    ComputeRejectedError,
    ComputeUnavailableError,
)

logger = logging.getLogger(__name__)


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
        retries: int = 2,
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
        self.retries = retries
        self.breaker = breaker or CircuitBreaker()

    def _post(self, path: str, payload: dict[str, Any], timeout_s: float) -> dict[str, Any]:
        body = json.dumps(payload, separators=(',', ':')).encode()
        url = self.base_url + path
        sign_path = urlsplit(url).path
        last_error: Exception | None = None
        for attempt in range(self.retries + 1):
            if not self.breaker.allow():
                msg = f'{self.name}: circuit breaker open'
                raise ComputeUnavailableError(msg)
            ts = str(int(time.time()))
            req = urllib.request.Request(  # noqa: S310 (URL from settings)
                url,
                data=body,
                method='POST',
                headers={
                    'Content-Type': 'application/json',
                    'X-Plsweb-Timestamp': ts,
                    'X-Plsweb-Signature': sign(self._secret, ts, 'POST', sign_path, body),
                },
            )
            try:
                with urllib.request.urlopen(req, timeout=timeout_s) as res:  # noqa: S310
                    data: dict[str, Any] = json.loads(res.read())
                    self.breaker.success()
                    return data
            except urllib.error.HTTPError as err:
                code = _error_code(err)
                if err.code == 429:
                    raise ComputeBusyError(f'{self.name}: busy') from err
                if 400 <= err.code < 500:
                    raise ComputeRejectedError(err.code, code) from err
                last_error = err  # 5xx: R or the platform failed; worth another try
            except (urllib.error.URLError, ConnectionError, TimeoutError) as err:
                last_error = err
            self.breaker.failure()
            logger.warning(
                '%s: call %s failed (attempt %s): %s', self.name, path, attempt + 1, last_error
            )
            if attempt < self.retries:
                time.sleep(0.5 * 2**attempt)
        msg = f'{self.name}: no answer from R ({last_error})'
        raise ComputeUnavailableError(msg)

    def run(self, job_request: dict[str, Any]) -> dict[str, Any]:
        """POST /v1/run and return the final job_status."""
        return self._post('/v1/run', job_request, self.run_timeout_s)

    def health(self) -> bool:
        """True when GET /health answers ok within the connect timeout."""
        try:
            with urllib.request.urlopen(  # noqa: S310
                self.base_url + '/health', timeout=self.connect_timeout_s
            ) as res:
                return bool(json.loads(res.read()).get('status') == 'ok')
        except (OSError, ValueError):
            return False


def _error_code(err: urllib.error.HTTPError) -> str:
    try:
        return str(json.loads(err.read())['error']['code'])
    except (ValueError, KeyError, TypeError):
        return 'unknown'
