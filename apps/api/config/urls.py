"""URL routes: everything lives under /api (Django Ninja)."""

from django.http import HttpRequest, HttpResponse, JsonResponse
from django.urls import path

from config.api import api
from core.api.errors import error_body

urlpatterns = [
    path('api/', api.urls),
]


def not_found(request: HttpRequest, exception: Exception) -> HttpResponse:
    """Answer unknown paths with the shared JSON error (used when DEBUG is off)."""
    return JsonResponse(error_body('not_found', 'no such endpoint'), status=404)


def server_error(request: HttpRequest) -> HttpResponse:
    """Answer crashes outside the API with the shared JSON error (used when DEBUG is off)."""
    return JsonResponse(error_body('internal', 'internal error'), status=500)


handler404 = not_found
handler500 = server_error
