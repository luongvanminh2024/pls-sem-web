"""Fetch a shared spreadsheet from a public link (docs/plan.md D1 steps 1.9-1.11).

The only place in the platform that downloads from an address a user typed, so it is strict:
https only, a short list of Google and Microsoft hosts (also for every redirect), a size cap,
short timeouts. A redirect to a sign-in page means the sheet is not shared with "anyone with
the link". The R engine never fetches user links: it reads the stored copy like an upload.
SharePoint / OneDrive for work answers an "anyone" link with a redirect that sets a guest
cookie (FedAuth) the next request must carry, so each fetch keeps its own cookie jar (thrown
away afterwards; cookies only go back to the host that set them).
"""

import http.cookiejar
import urllib.error
import urllib.request
from dataclasses import dataclass
from http.client import HTTPMessage
from typing import IO, Any
from urllib.parse import urlsplit

TIMEOUT_S = 30
MAX_REDIRECTS = 6

# Hosts a shared Google Sheet or OneDrive/SharePoint file is served from.
ALLOWED_HOSTS = (
    'docs.google.com',
    '.googleusercontent.com',
    '.sharepoint.com',
    '1drv.ms',
    'onedrive.live.com',
    'api.onedrive.com',
    '.files.1drv.com',
    '.livefilestore.com',
)
# Redirects to these mean "sign in first": the file is not shared publicly.
SIGN_IN_HOSTS = (
    'accounts.google.com',
    'login.microsoftonline.com',
    'login.live.com',
    'login.microsoft.com',
)


def _matches(host: str, patterns: tuple[str, ...]) -> bool:
    host = host.lower().rstrip('.')
    return any(host.endswith(p) if p.startswith('.') else host == p for p in patterns)


def host_allowed(url: str) -> bool:
    """True for an https URL on one of the allowed hosts."""
    parts = urlsplit(url)
    return parts.scheme == 'https' and _matches(parts.hostname or '', ALLOWED_HOSTS)


class LinkFetchError(Exception):
    """A link could not be fetched; `code` is shown to the user (uploadErr.<code>)."""

    def __init__(self, code: str, detail: str = '') -> None:
        super().__init__(detail or code)
        self.code = code


@dataclass
class Fetched:
    """Bytes of the file and what the server said it is."""

    data: bytes
    content_type: str


class _GuardedRedirects(urllib.request.HTTPRedirectHandler):
    """Follow a redirect only to an allowed host; a sign-in page means 'not shared'."""

    max_redirections = MAX_REDIRECTS

    def redirect_request(  # noqa: PLR0913, PLR0917 (signature of the base class)
        self,
        req: urllib.request.Request,
        fp: IO[bytes],
        code: int,
        msg: str,
        headers: HTTPMessage,
        newurl: str,
    ) -> urllib.request.Request | None:
        host = urlsplit(newurl).hostname or ''
        if _matches(host, SIGN_IN_HOSTS):
            raise LinkFetchError('link_not_shared', f'redirect to sign-in ({host})')
        if not host_allowed(newurl):
            raise LinkFetchError('link_bad', f'redirect to {host}')
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def _opener() -> urllib.request.OpenerDirector:
    """A fresh opener per fetch: guarded redirects plus a cookie jar for this fetch only."""
    jar = http.cookiejar.CookieJar()
    return urllib.request.build_opener(_GuardedRedirects(), urllib.request.HTTPCookieProcessor(jar))


def fetch_public_file(url: str, max_bytes: int) -> Fetched:
    """Download a publicly shared file; raise LinkFetchError with a user-facing code."""
    if not host_allowed(url):
        raise LinkFetchError('link_bad', 'host not allowed')
    req = urllib.request.Request(url, headers={'User-Agent': 'PLS-SEM-Web/1.0'})  # noqa: S310
    try:
        with _opener().open(req, timeout=TIMEOUT_S) as res:
            data: bytes = res.read(max_bytes + 1)
            headers: Any = res.headers
            content_type = str(headers.get('Content-Type', '')).lower()
    except LinkFetchError:
        raise
    except urllib.error.HTTPError as err:
        if err.code in {401, 403}:
            raise LinkFetchError('link_not_shared', f'HTTP {err.code}') from err
        if err.code == 404:
            raise LinkFetchError('link_not_found', 'HTTP 404') from err
        raise LinkFetchError('link_unreachable', f'HTTP {err.code}') from err
    except (urllib.error.URLError, TimeoutError, OSError) as err:
        raise LinkFetchError('link_unreachable', str(err)) from err
    if len(data) > max_bytes:
        raise LinkFetchError('file_too_large')
    if not data.strip():
        raise LinkFetchError('file_empty')
    return Fetched(data=data, content_type=content_type)
