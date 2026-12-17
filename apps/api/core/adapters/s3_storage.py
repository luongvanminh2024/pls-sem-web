"""S3Storage: any S3-compatible store (SeaweedFS locally, Supabase Storage, AWS S3, R2).

Only the standard library: links are signed with AWS Signature V4 in query-string form, and
Django's own reads also go through such links, so one code path serves every provider.
"""

import hashlib
import hmac
import json
import urllib.error
import urllib.request
from dataclasses import dataclass
from datetime import UTC, datetime
from typing import Any
from urllib.parse import quote, urlsplit

from core.ports import ObjectStorage

_TIMEOUT_S = 15


@dataclass(frozen=True)
class S3Config:
    """Connection settings. `public_endpoint` is what browsers use (defaults to `endpoint`)."""

    endpoint: str
    bucket: str
    access_key: str
    secret_key: str
    region: str = 'us-east-1'
    public_endpoint: str = ''


def _hmac(key: bytes, msg: str) -> bytes:
    return hmac.new(key, msg.encode(), hashlib.sha256).digest()


def presign_url(  # noqa: PLR0913
    *,
    method: str,
    endpoint: str,
    bucket: str,
    key: str,
    access_key: str,
    secret_key: str,
    region: str,
    expires_s: int,
    now: datetime | None = None,
) -> str:
    """Build a SigV4 pre-signed path-style URL (signed header: host; payload unsigned)."""
    parts = urlsplit(endpoint)
    host = parts.netloc
    base_path = parts.path.rstrip('/')
    uri = quote(f'{base_path}/{bucket}/{key}' if key else f'{base_path}/{bucket}', safe='/~')
    stamp = (now or datetime.now(UTC)).strftime('%Y%m%dT%H%M%SZ')
    day = stamp[:8]
    scope = f'{day}/{region}/s3/aws4_request'
    params = {
        'X-Amz-Algorithm': 'AWS4-HMAC-SHA256',
        'X-Amz-Credential': f'{access_key}/{scope}',
        'X-Amz-Date': stamp,
        'X-Amz-Expires': str(expires_s),
        'X-Amz-SignedHeaders': 'host',
    }
    query = '&'.join(
        f'{quote(k, safe="-_.~")}={quote(v, safe="-_.~")}' for k, v in sorted(params.items())
    )
    canonical = '\n'.join([method, uri, query, f'host:{host}', '', 'host', 'UNSIGNED-PAYLOAD'])
    to_sign = '\n'.join(
        ['AWS4-HMAC-SHA256', stamp, scope, hashlib.sha256(canonical.encode()).hexdigest()]
    )
    signing_key = _hmac(
        _hmac(_hmac(_hmac(f'AWS4{secret_key}'.encode(), day), region), 's3'), 'aws4_request'
    )
    signature = hmac.new(signing_key, to_sign.encode(), hashlib.sha256).hexdigest()
    return f'{parts.scheme}://{host}{uri}?{query}&X-Amz-Signature={signature}'


class S3Storage(ObjectStorage):
    """ObjectStorage over the S3 API."""

    def __init__(self, config: S3Config) -> None:
        self.config = config

    def _url(self, method: str, key: str, expires_s: int, *, public: bool) -> str:
        cfg = self.config
        endpoint = (cfg.public_endpoint or cfg.endpoint) if public else cfg.endpoint
        return presign_url(
            method=method,
            endpoint=endpoint,
            bucket=cfg.bucket,
            key=key,
            access_key=cfg.access_key,
            secret_key=cfg.secret_key,
            region=cfg.region,
            expires_s=expires_s,
        )

    def presign_get(self, key: str, expires_s: int, *, public: bool = False) -> str:
        """Return a time-limited download link."""
        return self._url('GET', key, expires_s, public=public)

    def presign_put(self, key: str, expires_s: int, *, public: bool = False) -> str:
        """Return a time-limited upload link for exactly one key."""
        return self._url('PUT', key, expires_s, public=public)

    def _request(
        self, method: str, key: str, data: bytes | None = None, content_type: str = ''
    ) -> tuple[int, bytes, dict[str, str]]:
        url = self._url(method, key, 60, public=False)
        headers = {'Content-Type': content_type} if content_type else {}
        req = urllib.request.Request(url, data=data, method=method, headers=headers)  # noqa: S310
        try:
            with urllib.request.urlopen(req, timeout=_TIMEOUT_S) as res:  # noqa: S310
                return res.status, res.read(), dict(res.headers)
        except urllib.error.HTTPError as err:
            return err.code, err.read(), dict(err.headers or {})

    def read_bytes(self, key: str) -> bytes | None:
        """Read an object, or None when it does not exist."""
        status, body, _ = self._request('GET', key)
        if status == 404:
            return None
        if status >= 300:
            msg = f'storage GET {key} failed: HTTP {status}'
            raise OSError(msg)
        return body

    def read_json(self, key: str) -> dict[str, Any] | None:
        """Read a small JSON object, or None when it does not exist."""
        body = self.read_bytes(key)
        if body is None:
            return None
        data = json.loads(body)
        if not isinstance(data, dict):
            msg = f'{key} is not a JSON object'
            raise TypeError(msg)
        return data

    def write_bytes(self, key: str, data: bytes, content_type: str) -> None:
        """Store one object."""
        status, _, _ = self._request('PUT', key, data, content_type)
        if status >= 300:
            msg = f'storage PUT {key} failed: HTTP {status}'
            raise OSError(msg)

    def size(self, key: str) -> int | None:
        """Size in bytes, or None when the object does not exist."""
        status, _, headers = self._request('HEAD', key)
        if status == 404:
            return None
        if status >= 300:
            msg = f'storage HEAD {key} failed: HTTP {status}'
            raise OSError(msg)
        return int(headers.get('Content-Length', '0'))

    def delete(self, key: str) -> None:
        """Delete one object (no error when it is already gone)."""
        status, _, _ = self._request('DELETE', key)
        if status >= 300 and status != 404:
            msg = f'storage DELETE {key} failed: HTTP {status}'
            raise OSError(msg)
