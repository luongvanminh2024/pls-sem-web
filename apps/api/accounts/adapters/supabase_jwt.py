"""SupabaseJwtVerifier: checks Supabase login tokens with the project's public keys (step D0.15).

Supabase signs access tokens with an asymmetric key (ES256 or RS256) and publishes the public keys
at `<SUPABASE_URL>/auth/v1/.well-known/jwks.json`. Django needs no secret for this: it fetches the
keys (cached for 10 minutes, refetched when a token names an unknown key after a rotation) and
checks signature, expiry, issuer and audience. Old HS256 tokens are refused on purpose.
"""

from typing import Any

import jwt

from core.ports import AuthError, AuthUser, AuthVerifier

ALGORITHMS = ['ES256', 'RS256']
AUDIENCE = 'authenticated'
JWKS_CACHE_S = 600
LEEWAY_S = 30  # clock difference tolerated between Supabase and this server


class SupabaseJwtVerifier(AuthVerifier):
    """AuthVerifier for tokens issued by one Supabase project."""

    def __init__(self, supabase_url: str, *, timeout_s: int = 5) -> None:
        self.issuer = supabase_url.rstrip('/') + '/auth/v1'
        self.jwks = jwt.PyJWKClient(
            self.issuer + '/.well-known/jwks.json',
            cache_keys=True,
            lifespan=JWKS_CACHE_S,
            timeout=timeout_s,
        )

    def verify(self, token: str) -> AuthUser:
        """Return the user of a valid token, or raise AuthError (never says why to the caller)."""
        try:
            key = self.jwks.get_signing_key_from_jwt(token)
            claims: dict[str, Any] = jwt.decode(
                token,
                key=key,
                algorithms=ALGORITHMS,
                audience=AUDIENCE,
                issuer=self.issuer,
                leeway=LEEWAY_S,
                options={'require': ['exp', 'sub', 'iss', 'aud']},
            )
        except (jwt.PyJWTError, ValueError) as err:
            msg = f'invalid Supabase token: {type(err).__name__}'
            raise AuthError(msg) from err
        app_meta = claims.get('app_metadata') or {}
        role = 'admin' if isinstance(app_meta, dict) and app_meta.get('role') == 'admin' else 'user'
        email = claims.get('email')
        return AuthUser(
            user_id=str(claims['sub']), email=email if isinstance(email, str) else None, role=role
        )
