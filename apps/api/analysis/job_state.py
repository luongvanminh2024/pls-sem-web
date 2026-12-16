r"""The job state machine: the ONLY list of allowed status changes (dev/plan.md section 7a).

    queued -> dispatched -> running -> done
                 |            |  \-> error / cancelled
                 |            \--> queued   (R died: send again)
                 \--> queued / done / error / cancelled

A job may be sent to R at most MAX_DISPATCHES times (first send + 2 resends).
Pure logic: no database, no Django.
"""

from typing import Final

QUEUED: Final = 'queued'
DISPATCHED: Final = 'dispatched'
RUNNING: Final = 'running'
DONE: Final = 'done'
ERROR: Final = 'error'
CANCELLED: Final = 'cancelled'

MAX_DISPATCHES: Final = 3

TRANSITIONS: Final[dict[str, frozenset[str]]] = {
    QUEUED: frozenset({DISPATCHED, ERROR, CANCELLED}),
    # From dispatched, R's reply may say done/error before any progress was seen.
    DISPATCHED: frozenset({RUNNING, DONE, ERROR, CANCELLED, QUEUED}),
    RUNNING: frozenset({DONE, ERROR, CANCELLED, QUEUED}),
    DONE: frozenset(),
    ERROR: frozenset(),
    CANCELLED: frozenset(),
}

TERMINAL: Final = frozenset(state for state, nexts in TRANSITIONS.items() if not nexts)


class InvalidTransitionError(Exception):
    """A status change that the state machine does not allow."""

    def __init__(self, current: str, target: str) -> None:
        super().__init__(f'job cannot go from {current} to {target}')
        self.current = current
        self.target = target


class DispatchLimitError(Exception):
    """The job was already sent to R MAX_DISPATCHES times."""


def check_transition(current: str, target: str, dispatch_attempts: int = 0) -> None:
    """Raise if `current -> target` is not allowed; return None when it is."""
    if current not in TRANSITIONS or target not in TRANSITIONS[current]:
        raise InvalidTransitionError(current, target)
    if target == DISPATCHED and dispatch_attempts >= MAX_DISPATCHES:
        msg = f'job already sent {dispatch_attempts} times (limit {MAX_DISPATCHES})'
        raise DispatchLimitError(msg)
