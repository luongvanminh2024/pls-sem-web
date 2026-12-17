"""Turning a shared-sheet link into a file download (docs/plan.md D1 steps 1.9-1.11).

Google Sheets (e.g. the answers sheet of a Google Form): .../spreadsheets/d/<id>/edit#gid=<n>
becomes the CSV export of that tab; a "published to the web" link (/d/e/<id>/pubhtml) becomes
its CSV output. OneDrive for work/school or SharePoint (e.g. the Excel file of a Microsoft
Form): the share link with download=1. Personal OneDrive (1drv.ms, onedrive.live.com): the
OneDrive shares API. The file kind is then told from its first bytes.
"""

import base64
import re
from dataclasses import dataclass
from urllib.parse import parse_qs, urlencode, urlsplit, urlunsplit

from core.adapters.public_links import Fetched, LinkFetchError

GOOGLE = 'google_sheets'
MICROSOFT = 'excel_online'

_SHEET_ID = re.compile(r'/spreadsheets/d/(e/)?([A-Za-z0-9_-]{10,})')


@dataclass(frozen=True)
class LinkPlan:
    """Where to download a shared sheet from, and which service it is."""

    download_url: str
    provider: str


def _gid(url: str) -> str | None:
    parts = urlsplit(url)
    found = parse_qs(parts.query).get('gid') or parse_qs(parts.fragment).get('gid')
    return found[0] if found and found[0].isdigit() else None


def plan_download(url: str) -> LinkPlan:
    """Download address for a shared Google Sheet or OneDrive/SharePoint Excel link."""
    url = url.strip()
    parts = urlsplit(url)
    host = (parts.hostname or '').lower()
    if parts.scheme not in {'https', 'http'} or not host:
        raise LinkFetchError('link_bad', 'not a web address')
    if host == 'docs.google.com':
        match = _SHEET_ID.search(parts.path)
        if not match:
            raise LinkFetchError('link_bad', 'not a Google Sheets link')
        published, sheet = match.group(1), match.group(2)
        gid = _gid(url)
        if published:
            query = {'output': 'csv', **({'gid': gid} if gid else {})}
            target = f'https://docs.google.com/spreadsheets/d/e/{sheet}/pub?{urlencode(query)}'
        else:
            query = {'format': 'csv', **({'gid': gid} if gid else {})}
            target = f'https://docs.google.com/spreadsheets/d/{sheet}/export?{urlencode(query)}'
        return LinkPlan(target, GOOGLE)
    if host.endswith('.sharepoint.com'):
        query = {k: v[0] for k, v in parse_qs(parts.query).items() if k != 'download'}
        query['download'] = '1'
        target = urlunsplit(('https', parts.netloc, parts.path, urlencode(query), ''))
        return LinkPlan(target, MICROSOFT)
    if host in {'1drv.ms', 'onedrive.live.com'}:
        token = base64.urlsafe_b64encode(url.encode()).decode().rstrip('=')
        return LinkPlan(f'https://api.onedrive.com/v1.0/shares/u!{token}/root/content', MICROSOFT)
    raise LinkFetchError('link_bad', f'unsupported host {host}')


def file_format_of_bytes(fetched: Fetched) -> str:
    """xlsx (a zip) or csv; an HTML page means a sign-in or preview page, not the data."""
    head = fetched.data[:512].lstrip().lower()
    if fetched.data[:2] == b'PK':
        return 'xlsx'
    if 'text/html' in fetched.content_type or head.startswith((b'<!doctype', b'<html')):
        raise LinkFetchError('link_not_shared', 'got a web page instead of the file')
    return 'csv'
