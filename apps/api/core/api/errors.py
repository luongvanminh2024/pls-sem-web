"""One error shape for every API response: {"error": {"code", "message", "params"}}.

The web app turns `code` into text through packages/i18n (errors.<code>), so messages here
are for logs and developers, not for end users.
"""

import logging
from typing import Any

from django.http import HttpRequest, HttpResponse
from ninja import NinjaAPI
from ninja.errors import AuthenticationError, HttpError, ValidationError

logger = logging.getLogger(__name__)


def error_body(code: str, message: str, params: dict[str, Any] | None = None) -> dict[str, Any]:
    """Build the shared error body."""
    return {'error': {'code': code, 'message': message, 'params': params or {}}}


def register_error_handlers(api: NinjaAPI) -> None:
    """Attach the shared error format to the Ninja API."""

    @api.exception_handler(ValidationError)
    def on_validation(request: HttpRequest, exc: ValidationError) -> HttpResponse:
        return api.create_response(
            request,
            error_body('invalid_request', 'request validation failed', {'errors': exc.errors}),
            status=422,
        )

    @api.exception_handler(AuthenticationError)
    def on_auth(request: HttpRequest, exc: AuthenticationError) -> HttpResponse:
        return api.create_response(
            request, error_body('unauthorized', 'authentication required'), status=401
        )

    @api.exception_handler(HttpError)
    def on_http(request: HttpRequest, exc: HttpError) -> HttpResponse:
        return api.create_response(
            request, error_body('http_error', str(exc)), status=exc.status_code
        )

    @api.exception_handler(Exception)
    def on_unexpected(request: HttpRequest, exc: Exception) -> HttpResponse:
        logger.exception('unhandled error on %s', request.path)
        return api.create_response(request, error_body('internal', 'internal error'), status=500)
