"""Offline check of SupabaseJwtVerifier (D0.15): a fake Supabase JWKS endpoint on localhost.

Run from apps/api:  .venv/Scripts/python devtools/try_supabase_jwt.py
"""

import json
import sys
import threading
import time
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

import jwt
from cryptography.hazmat.primitives.asymmetric import ec
from jwt.algorithms import ECAlgorithm

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from accounts.adapters.supabase_jwt import SupabaseJwtVerifier
from core.ports import AuthError

key = ec.generate_private_key(ec.SECP256R1())
other = ec.generate_private_key(ec.SECP256R1())
jwk = json.loads(ECAlgorithm.to_jwk(key.public_key()))
jwk.update(kid='k1', alg='ES256', use='sig')


class Jwks(BaseHTTPRequestHandler):
    def do_GET(self):
        body = json.dumps({'keys': [jwk]}).encode()
        self.send_response(200 if self.path == '/auth/v1/.well-known/jwks.json' else 404)
        self.send_header('Content-Type', 'application/json')
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, *args):
        pass


server = HTTPServer(('127.0.0.1', 0), Jwks)
threading.Thread(target=server.serve_forever, daemon=True).start()
url = f'http://127.0.0.1:{server.server_port}'
issuer = url + '/auth/v1'
verifier = SupabaseJwtVerifier(url)
now = int(time.time())
base = {
    'sub': 'user-1',
    'email': 'u@example.com',
    'aud': 'authenticated',
    'iss': issuer,
    'iat': now,
    'exp': now + 3600,
    'app_metadata': {'provider': 'email'},
}


def sign(claims, k=key, kid='k1', alg='ES256'):
    return jwt.encode(claims, k, algorithm=alg, headers={'kid': kid})


failures = 0


def check(label, token, ok, role=None):
    global failures
    try:
        user = verifier.verify(token)
        passed = ok and (role is None or user.role == role)
    except AuthError:
        passed = not ok
    failures += 0 if passed else 1
    print(('PASS  ' if passed else 'FAIL  ') + label)


check('valid ES256 token', sign(base), ok=True, role='user')
check(
    'admin role from app_metadata',
    sign({**base, 'app_metadata': {'role': 'admin'}}),
    ok=True,
    role='admin',
)
check(
    'admin claimed in user_metadata is ignored',
    sign({**base, 'user_metadata': {'role': 'admin'}}),
    ok=True,
    role='user',
)
check('expired token refused', sign({**base, 'exp': now - 120}), ok=False)
check('wrong audience refused', sign({**base, 'aud': 'anon'}), ok=False)
check(
    'other project (issuer) refused',
    sign({**base, 'iss': 'https://evil.supabase.co/auth/v1'}),
    ok=False,
)
check('signed by another key refused', sign(base, k=other), ok=False)
check(
    'HS256 token refused',
    jwt.encode(base, 'x' * 32, algorithm='HS256', headers={'kid': 'k1'}),
    ok=False,
)
check('garbage refused', 'not-a-token', ok=False)
check('missing sub refused', sign({k: v for k, v in base.items() if k != 'sub'}), ok=False)
print('ALL PASS' if failures == 0 else f'{failures} FAILED')
