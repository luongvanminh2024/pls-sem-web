"""SentryErrorReporter: keeps writing app_errors and also sends each error to Sentry (D0.15).

The app_errors table stays the record the admin page reads; Sentry adds alerts and stack traces.
A Sentry failure never hides the original error.
"""

from typing import Any

import sentry_sdk

from core.ports import ErrorReporter


class SentryErrorReporter(ErrorReporter):
    """ErrorReporter that forwards to another reporter, then to Sentry."""

    def __init__(self, inner: ErrorReporter) -> None:
        self.inner = inner

    def report(  # noqa: PLR0913
        self,
        *,
        source: str,
        code: str,
        message: str = '',
        job_id: str | None = None,
        user_id: str | None = None,
        context: dict[str, Any] | None = None,
    ) -> None:
        """Record in app_errors, then in Sentry with the error code as fingerprint."""
        self.inner.report(
            source=source,
            code=code,
            message=message,
            job_id=job_id,
            user_id=user_id,
            context=context,
        )
        try:
            with sentry_sdk.new_scope() as scope:
                scope.set_tag('source', source)
                scope.set_tag('code', code)
                if job_id:
                    scope.set_tag('job_id', job_id)
                if user_id:
                    scope.set_user({'id': user_id})
                scope.set_context('details', dict(context or {}))
                scope.fingerprint = [source, code]
                sentry_sdk.capture_message(f'{code}: {message}', level='error')
        except Exception:  # noqa: S110 (Sentry trouble must not break error reporting)
            pass
