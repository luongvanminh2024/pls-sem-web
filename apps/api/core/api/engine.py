"""/api/v1/engine/wake: start waking the R engine early (free hosts sleep when unused).

The upload screen calls it as soon as it opens, so R is likely awake by the time a file needs
reading. It only checks /health; it never sends work.
"""

from django.http import HttpRequest
from ninja import Router, Schema

from core.container import get_compute

router = Router(tags=['engine'])


class WakeOut(Schema):
    """Whether an R engine answered /health."""

    ready: bool


@router.post('/wake', response=WakeOut)
def wake(request: HttpRequest) -> WakeOut:
    """Ping the engine's /health (a sleeping host starts waking up on this request)."""
    return WakeOut(ready=get_compute().health())
