"""Check of the daily cron (D0.16) inside the api container:
    docker compose -f infra/docker-compose.yml exec -T api python devtools/try_cron.py
Makes three jobs look two hours old (queued; dispatched with no news; dispatched with R's final
status left in storage), runs the daily task, and checks the endpoint's secret handling.
"""

import hashlib
import json
import os
import sys
import urllib.request
from datetime import timedelta
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
import django

django.setup()
from django.test import Client, override_settings
from django.utils import timezone

from analysis.models import Job
from analysis.services.job_request import progress_key, result_key
from analysis.services.runner import JobRunner
from core.container import get_storage
from core.models import AppError

failures = 0


def check(ok, label):
    global failures
    failures += 0 if ok else 1
    print(('PASS  ' if ok else 'FAIL  ') + label, flush=True)


runner, store = JobRunner(), get_storage()
old = timezone.now() - timedelta(hours=2)


def put(key, body):
    req = urllib.request.Request(store.presign_put(key, 60), data=body, method='PUT')
    urllib.request.urlopen(req, timeout=10).close()


queued = runner.create_sample_job('mobi')
silent = runner.create_sample_job('mobi')
runner.jobs.move(silent.id, 'dispatched', backend='local')
finished = runner.create_sample_job('mobi')
runner.jobs.move(finished.id, 'dispatched', backend='local')
result = json.dumps({'blocks': []}).encode()
put(result_key(finished.id), result)
put(
    progress_key(finished.id),
    json.dumps(
        {
            'message': 'job_status',
            'job_id': str(finished.id),
            'status': 'done',
            'progress': 100,
            'sha256': hashlib.sha256(result).hexdigest(),
        }
    ).encode(),
)
fresh = runner.create_sample_job('mobi')  # created now: must be left alone
Job.objects.filter(id__in=[queued.id, silent.id, finished.id]).update(created_at=old)

client = Client(HTTP_HOST='localhost')
with override_settings(CRON_SECRET=''):
    check(client.get('/api/v1/cron/daily').status_code == 503, 'no CRON_SECRET configured -> 503')
with override_settings(CRON_SECRET='s' * 40):
    check(
        client.get('/api/v1/cron/daily', HTTP_AUTHORIZATION='Bearer wrong').status_code == 401,
        'wrong bearer token -> 401',
    )
    res = client.get('/api/v1/cron/daily', HTTP_AUTHORIZATION='Bearer ' + 's' * 40)
    check(res.status_code == 200, f'right token -> 200 {res.json()}')

status = {j.id: j for j in Job.objects.filter(id__in=[queued.id, silent.id, finished.id, fresh.id])}
check(
    status[queued.id].status == 'error' and status[queued.id].error_code == 'abandoned',
    'old queued job -> error abandoned',
)
check(
    status[silent.id].status == 'error' and status[silent.id].error_code == 'abandoned',
    'old dispatched job without news -> error abandoned',
)
check(status[finished.id].status == 'done', 'old job whose R result was left in storage -> done')
check(status[fresh.id].status == 'queued', 'recent job left alone')
row = AppError.objects.filter(code='cron_daily').order_by('-created_at').first()
check(
    row is not None and row.context.get('level') == 'info',
    f'cron_daily info row: {row and row.message}',
)
print('ALL PASS' if failures == 0 else f'{failures} FAILED')
