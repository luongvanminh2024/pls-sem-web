"""Database probe used by the health check."""

import logging

from django.db import connection
from django.db.utils import Error as DatabaseError

logger = logging.getLogger(__name__)


def database_answers() -> bool:
    """Return True when a trivial query succeeds."""
    try:
        with connection.cursor() as cursor:
            cursor.execute('SELECT 1')
            row: tuple[object, ...] | None = cursor.fetchone()
            return row == (1,)
    except DatabaseError:
        logger.exception('database health check failed')
        return False
