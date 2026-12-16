"""Manual check of step D0.10: job state machine, events, runs and app_errors.

Run it inside Django's shell (it creates two test jobs and leaves them, marked analysis='d0.10-check'):
    python manage.py shell < devtools/try_job_state.py
or with docker compose (from the repository root):
    docker compose -f infra/docker-compose.yml exec -T api python manage.py shell < apps/api/devtools/try_job_state.py
"""

from analysis import job_state
from analysis.models import Run
from analysis.services.jobs import JobService
from core.repositories.app_errors import AppErrorRepository

failures = 0


def check(ok, label):
    global failures
    failures += 0 if ok else 1
    print(('PASS  ' if ok else 'FAIL  ') + label)


svc = JobService()

# 1. A job that succeeds: queued -> dispatched -> running -> done.
job = svc.create(analysis='d0.10-check')
check(job.status == 'queued', 'new job starts as queued')
svc.move(job.id, 'dispatched', backend='local')
svc.move(job.id, 'running', progress=10)
done = svc.move(job.id, 'done', result_sha256='0' * 64)
check(
    done.status == 'done' and done.progress == 100 and done.dispatch_attempts == 1,
    'valid path reaches done',
)
check(
    Run.objects.filter(job_id=job.id, status='done').count() == 1, 'job_finished added one runs row'
)

# 2. Wrong moves are blocked.
try:
    svc.move(job.id, 'running')
    check(False, 'done -> running is blocked')
except job_state.InvalidTransitionError:
    check(True, 'done -> running is blocked')

# 3. Resends are limited: at most 3 dispatches (first + 2 resends).
job2 = svc.create(analysis='d0.10-check')
for _ in range(3):
    svc.move(job2.id, 'dispatched', backend='local')
    svc.move(job2.id, 'queued')
try:
    svc.move(job2.id, 'dispatched')
    check(False, 'fourth dispatch is blocked')
except job_state.DispatchLimitError:
    check(True, 'fourth dispatch is blocked')

# 4. A failure sends job_failed: one app_errors row and one runs row.
before = AppErrorRepository().count_for_job(job2.id)
svc.move(
    job2.id,
    'error',
    error_code='r_not_responding',
    error_message='no answer after 3 tries',
    error_source='api',
)
check(
    AppErrorRepository().count_for_job(job2.id) == before + 1, 'job_failed added one app_errors row'
)
check(
    Run.objects.filter(job_id=job2.id, status='error').count() == 1, 'job_failed added one runs row'
)

print('ALL PASS' if failures == 0 else f'{failures} FAILED')
