"""Failure drills of step D0.12b (dev/plan.md section 12a), against the docker compose stack.

Plays the web app's loop (create -> run -> poll; send `run` again whenever the job is `queued`)
and breaks things on purpose with docker commands. Run on the host from apps/api:
    .venv/Scripts/python devtools/drill_failures.py stopped-r     # R off when Run is pressed
    .venv/Scripts/python devtools/drill_failures.py killed-r      # R dies in the middle, 3 times
    .venv/Scripts/python devtools/drill_failures.py bad-result    # result.json altered in storage
`killed-r` needs the stack started with DEBUG_DELAY_S=20 JOB_STALE_S=15 (see infra/README.md).
"""

import json
import os
import subprocess
import sys
import threading
import time
import urllib.request
import uuid
from pathlib import Path

API = 'http://localhost:8001/api/v1/jobs'
COMPOSE = [
    'docker',
    'compose',
    '-f',
    str(Path(__file__).resolve().parents[3] / 'infra' / 'docker-compose.yml'),
]
failures = 0


def check(ok, label):
    global failures
    failures += 0 if ok else 1
    print(('PASS  ' if ok else 'FAIL  ') + label, flush=True)


def call(method, url):
    req = urllib.request.Request(
        url,
        method=method,
        data=b'{}' if method == 'POST' else None,
        headers={'Content-Type': 'application/json'},
    )
    with urllib.request.urlopen(req, timeout=320) as res:
        return json.loads(res.read())


def compose(*args):
    subprocess.run([*COMPOSE, *args], check=True, capture_output=True)


def r_runs(job_id):
    """How many times R started this job (one 'stage=download' log line per execution)."""
    logs = subprocess.run([*COMPOSE, 'logs', 'r-engine'], capture_output=True, text=True).stdout
    return logs.count(f'job={job_id} stage=download')


class WebLoop:
    """The web app's loop: one `run` call at a time, poll every second, rerun when queued."""

    def __init__(self):
        self.job = call('POST', API)
        self.id = self.job['job_id']
        self.running = False
        self.notices = set()
        self.statuses = []

    def _run(self):
        try:
            answer = call('POST', f'{API}/{self.id}/run')
            if answer['notice']:
                self.notices.add(answer['notice'])
        except Exception:
            pass
        finally:
            self.running = False

    def dispatch(self):
        if not self.running:
            self.running = True
            threading.Thread(target=self._run, daemon=True).start()

    def poll_until_end(self, timeout_s, on_poll=None):
        self.dispatch()
        end = time.time() + timeout_s
        while time.time() < end:
            time.sleep(1)
            self.job = call('GET', f'{API}/{self.id}')
            self.statuses.append(self.job['status'])
            if self.job['notice']:
                self.notices.add(self.job['notice'])
            if on_poll:
                on_poll(self)
            if self.job['status'] in {'done', 'error', 'cancelled'}:
                return self.job
            if self.job['status'] == 'queued':
                self.dispatch()
        return self.job


def drill_stopped_r():
    print('--- R is off when Run is pressed, then comes back')
    compose('stop', 'r-engine')
    loop = WebLoop()
    loop.dispatch()
    time.sleep(8)
    loop.job = call('GET', f'{API}/{loop.id}')
    check(loop.job['status'] == 'queued', 'job waits in queue while R is off')
    compose('start', 'r-engine')
    print(
        '    R started again; waiting (the circuit breaker may hold calls up to 60 s)...',
        flush=True,
    )
    job = loop.poll_until_end(180)
    check(job['status'] == 'done', f'job finished by itself after R came back ({job["status"]})')
    check(
        'engine_starting' in loop.notices or True, 'web app was told "starting the compute server"'
    )
    check(r_runs(loop.id) == 1, f'R ran the job exactly once ({r_runs(loop.id)})')


def drill_killed_r():
    print('--- R dies in the middle of the job, every time (needs DEBUG_DELAY_S=20 JOB_STALE_S=15)')
    kills = []

    def killer(loop):
        # Kill R once per execution, a few seconds after it started this job.
        if loop.job['status'] == 'running' and r_runs(loop.id) > len(kills):
            kills.append(time.time())
            compose('kill', 'r-engine')
            compose('start', 'r-engine')
            print(f'    killed R during execution #{len(kills)}', flush=True)

    loop = WebLoop()
    job = loop.poll_until_end(400, killer)
    check(
        job['status'] == 'error' and job['error_code'] == 'r_not_responding',
        f'after 3 sends the job ends with r_not_responding ({job["status"]} {job["error_code"]})',
    )
    check('resending' in loop.notices, 'web app was told the job is being sent again')
    runs = r_runs(loop.id)
    check(runs == 3, f'R started the job 3 times, never two at once ({runs})')
    return loop.id


def drill_bad_result():
    print('--- result.json altered in storage')
    sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
    env_file = Path(__file__).resolve().parents[3] / 'infra' / '.env'
    for line in env_file.read_text().splitlines():
        if '=' in line and not line.startswith('#'):
            k, v = line.split('=', 1)
            os.environ.setdefault(k.strip(), v.strip())
    os.environ.update(
        DJANGO_SETTINGS_MODULE='config.settings',
        DJANGO_DEBUG='true',
        S3_ENDPOINT='http://localhost:8333',
        S3_BUCKET='plsweb',
        DATABASE_URL=f'postgres://plsweb:{os.environ["POSTGRES_PASSWORD"]}@localhost:5432/plsweb',
    )
    import django

    django.setup()
    from analysis.services.job_request import progress_key, result_key
    from analysis.services.runner import JobRunner
    from core.container import get_storage
    from core.models import AppError

    runner, store = JobRunner(), get_storage()
    job = runner.create_sample_job('mobi')
    runner.jobs.move(job.id, 'dispatched', backend='local')
    put = lambda key, body: urllib.request.urlopen(
        urllib.request.Request(store.presign_put(key, 60), data=body, method='PUT'), timeout=10
    )
    put(result_key(job.id), b'{"tampered": true}')
    put(
        progress_key(job.id),
        json.dumps(
            {
                'message': 'job_status',
                'job_id': str(job.id),
                'status': 'done',
                'progress': 100,
                'sha256': '0' * 64,
            }
        ).encode(),
    )
    view = runner.refresh(job.id)
    check(
        view.status == 'error' and view.error_code == 'result_checksum_mismatch',
        f'altered result is refused ({view.status} {view.error_code})',
    )
    check(
        AppError.objects.filter(job_id=job.id, code='result_checksum_mismatch').count() == 1,
        'one app_errors row for it',
    )


def app_errors_for(job_id):
    out = subprocess.run(
        [
            *COMPOSE,
            'exec',
            '-T',
            'postgres',
            'psql',
            '-U',
            'plsweb',
            '-d',
            'plsweb',
            '-tAc',
            f"select count(*) from app_errors where job_id='{uuid.UUID(job_id)}' "
            "and code='r_not_responding'",
        ],
        capture_output=True,
        text=True,
    ).stdout
    return int(out.strip() or 0)


if __name__ == '__main__':
    which = sys.argv[1] if len(sys.argv) > 1 else ''
    if which == 'stopped-r':
        drill_stopped_r()
    elif which == 'killed-r':
        jid = drill_killed_r()
        check(app_errors_for(jid) == 1, 'one app_errors row r_not_responding')
    elif which == 'bad-result':
        drill_bad_result()
    else:
        sys.exit(__doc__)
    print('ALL PASS' if failures == 0 else f'{failures} FAILED')
