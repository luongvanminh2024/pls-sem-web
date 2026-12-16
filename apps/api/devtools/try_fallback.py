"""Manual check of step D0.11b: FallbackRClient (Vercel first, Render when Vercel fails).

Render is not set up yet (D0.15), so the local R engine plays "render" and "vercel" points to an
address where nothing answers. Run inside the api container (stack up), from the repository root:
    docker compose -f infra/docker-compose.yml exec -T api python devtools/try_fallback.py
"""

import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import django

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
django.setup()

from django.conf import settings  # noqa: E402

from analysis.repositories.jobs import JobRepository  # noqa: E402
from analysis.services.job_request import build_job_request, load_sample, progress_key  # noqa: E402
from analysis.services.jobs import JobService  # noqa: E402
from core.adapters.fallback_r_client import FallbackRClient  # noqa: E402
from core.adapters.http_r_client import HttpRClient  # noqa: E402
from core.container import get_storage  # noqa: E402

failures = 0


def check(ok, label):
    global failures
    failures += 0 if ok else 1
    print(('PASS  ' if ok else 'FAIL  ') + label)


secret = settings.PLSWEB_R['hmac_secret']
vercel = HttpRClient(
    name='vercel', base_url='http://vercel-is-off.invalid:8000', secret=secret, connect_timeout_s=2
)
render = HttpRClient(name='render', base_url=settings.PLSWEB_R['urls']['local'], secret=secret)
client = FallbackRClient(vercel, render, max_primary_bootstrap=4000)
storage = get_storage()
jobs = JobService()
repo = JobRepository()
sample = load_sample('mobi')


def run_job(bootstrap):
    job = jobs.create(analysis='pls')
    attempts = []

    def on_attempt(name):
        attempts.append(name)
        job.backend = name
        repo.save(job, ['backend'])

    jobs.move(job.id, 'dispatched')
    req = build_job_request(
        job,
        model=sample['model'],
        run_settings={**sample['run_settings'], 'bootstrap_samples': bootstrap},
        input_spec=sample['input'],
        storage=storage,
    )
    status = client.run(req, on_attempt)
    jobs.move(
        job.id,
        'done' if status.get('status') == 'done' else 'error',
        result_sha256=status.get('sha256', ''),
        error_code=(status.get('error') or {}).get('code', ''),
    )
    return repo.get(job.id), status, attempts


# 1. Vercel is off: the job moves to "render" by itself and finishes.
job, status, attempts = run_job(2000)
check(status.get('status') == 'done', 'job finished although Vercel is off')
check(
    job.backend == 'render' and attempts == ['render'],
    f'jobs.backend = render (attempts: {attempts})',
)
check(
    (storage.read_json(progress_key(job.id)) or {}).get('status') == 'done',
    'progress.json says done',
)

# 2. 5000 bootstrap samples: straight to render, Vercel is never asked.
job, status, attempts = run_job(5000)
check(status.get('status') == 'done' and attempts == ['render'], 'long job goes straight to render')

print('ALL PASS' if failures == 0 else f'{failures} FAILED')
