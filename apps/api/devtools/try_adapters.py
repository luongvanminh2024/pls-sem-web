"""Manual check of step D0.11: the adapters against the docker compose stack.

Run on the host (stack up: docker compose -f infra/docker-compose.yml up -d), from apps/api:
    .venv/Scripts/python devtools/try_adapters.py
It reads the keys from infra/.env (never printed) and talks to localhost ports like a browser.
"""

import os
import sys
import urllib.request
import uuid
from pathlib import Path

HERE = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(HERE))

infra_env = HERE.parent.parent / 'infra' / '.env'
for line in infra_env.read_text().splitlines():
    if '=' in line and not line.startswith('#'):
        k, v = line.split('=', 1)
        os.environ.setdefault(k.strip(), v.strip())
os.environ.update(
    DJANGO_SETTINGS_MODULE='config.settings',
    DJANGO_DEBUG='true',
    S3_ENDPOINT='http://localhost:8333',
    S3_BUCKET='plsweb',
    R_BACKEND='local',
    R_LOCAL_URL='http://localhost:8000',
    DATABASE_URL=f'postgres://plsweb:{os.environ["POSTGRES_PASSWORD"]}@localhost:5432/plsweb',
)

import django  # noqa: E402

django.setup()

from accounts.adapters.dev_fake_auth import DevFakeAuth, DevFakeAuthRefusedError  # noqa: E402
from core import container  # noqa: E402
from core.models import AppError  # noqa: E402
from core.ports import AuthError, ComputeRejectedError  # noqa: E402

failures = 0


def check(ok, label):
    global failures
    failures += 0 if ok else 1
    print(('PASS  ' if ok else 'FAIL  ') + label)


# 1. Storage: ask for an upload link, push a file with it (like the browser), read it back.
store = container.get_storage()
key = f'checks/d0.11-{uuid.uuid4()}.json'
put_url = store.presign_put(key, 300, public=True)
req = urllib.request.Request(put_url, data=b'{"hello": "seaweedfs"}', method='PUT')
with urllib.request.urlopen(req, timeout=10) as res:
    check(res.status == 200, 'upload with a pre-signed link')
check(store.size(key) == 22, 'stored file has the right size')
check(store.read_json(key) == {'hello': 'seaweedfs'}, 'Django reads the file back')
with urllib.request.urlopen(store.presign_get(key, 60, public=True), timeout=10) as res:
    check(res.read() == b'{"hello": "seaweedfs"}', 'download with a pre-signed link')
store.delete(key)
check(store.size(key) is None, 'file deleted')
check(store.read_json('checks/does-not-exist.json') is None, 'missing file reads as None')

# 2. R: health, and a signed call reaches R (an empty body is rejected as invalid_request).
r = container.get_compute()
check(r.health(), 'R engine answers /health')
try:
    r.run({})
    check(False, 'signed call is checked by R')
except ComputeRejectedError as err:
    check(
        err.status == 400 and err.code == 'invalid_request',
        'signed call accepted, bad body rejected (400)',
    )

# 3. DevFakeAuth: works with DEBUG on, refuses to exist with DEBUG off.
auth = container.get_auth_verifier()
check(auth.verify('dev:a').email == 'a@dev.local', 'dev login "a" works')
try:
    auth.verify('dev:nobody')
    check(False, 'unknown dev user refused')
except AuthError:
    check(True, 'unknown dev user refused')
try:
    DevFakeAuth(debug=False)
    check(False, 'DevFakeAuth refuses DEBUG=False')
except DevFakeAuthRefusedError:
    check(True, 'DevFakeAuth refuses DEBUG=False')

# 4. Error reporter writes app_errors.
before = AppError.objects.count()
container.get_error_reporter().report(source='api', code='d0.11_check', message='adapter check')
check(AppError.objects.count() == before + 1, 'DbErrorReporter wrote one app_errors row')

print('ALL PASS' if failures == 0 else f'{failures} FAILED')
