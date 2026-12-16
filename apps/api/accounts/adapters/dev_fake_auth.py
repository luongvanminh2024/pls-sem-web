"""DevFakeAuth: pretend logins for local development only (dev/plan.md section 9).

The web app sends `Authorization: Bearer dev:<name>` with name `a`, `b` or `admin`.
Refuses to exist unless DEBUG is on, so it can never run in test or production.
"""

from core.ports import AuthError, AuthUser, AuthVerifier

DEV_USERS: dict[str, AuthUser] = {
    'a': AuthUser(user_id='00000000-0000-4000-8000-00000000000a', email='a@dev.local'),
    'b': AuthUser(user_id='00000000-0000-4000-8000-00000000000b', email='b@dev.local'),
    'admin': AuthUser(
        user_id='00000000-0000-4000-8000-0000000000ad', email='admin@dev.local', role='admin'
    ),
}


class DevFakeAuthRefusedError(RuntimeError):
    """DevFakeAuth was asked for while DEBUG is off."""


class DevFakeAuth(AuthVerifier):
    """AuthVerifier that trusts `dev:<name>` tokens. Development machines only."""

    def __init__(self, *, debug: bool) -> None:
        if not debug:
            msg = 'DevFakeAuth only runs with DJANGO_DEBUG=true; use a real AUTH_BACKEND'
            raise DevFakeAuthRefusedError(msg)

    def verify(self, token: str) -> AuthUser:
        """Return the dev user named in the token."""
        prefix, _, name = token.partition(':')
        user = DEV_USERS.get(name) if prefix == 'dev' else None
        if user is None:
            msg = 'unknown dev token'
            raise AuthError(msg)
        return user
