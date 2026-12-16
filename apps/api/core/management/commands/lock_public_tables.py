"""Close every table to Supabase's public API (step D0.15: "RLS deny-all").

Supabase publishes the `public` schema through its Data API to anyone holding the publishable key.
Our data is only reached through Django, so after each `migrate` this command:
  1. turns on Row Level Security on every table in `public` with no policy (= nobody may read or
     write through the API; Django connects as the table owner and is not affected);
  2. revokes table and sequence rights from the API roles `anon` and `authenticated`, and stops them
     from getting rights on tables created later.
Safe to run again. On a database without those roles (local Docker Postgres) it only does step 1.
"""

from typing import Any

from django.core.management.base import BaseCommand, CommandError
from django.db import connection

API_ROLES = ('anon', 'authenticated')


class Command(BaseCommand):
    """`python manage.py lock_public_tables`."""

    help = 'Enable RLS (no policies) on every public table and revoke Supabase API roles'

    def handle(self, *args: Any, **options: Any) -> None:
        """Apply the lock and report what was done."""
        if connection.vendor != 'postgresql':
            msg = 'lock_public_tables needs PostgreSQL'
            raise CommandError(msg)
        with connection.cursor() as cur:
            cur.execute("SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY 1")
            tables = [row[0] for row in cur.fetchall()]
            for table in tables:
                name = connection.ops.quote_name(table)
                cur.execute(f'ALTER TABLE public.{name} ENABLE ROW LEVEL SECURITY')
            cur.execute('SELECT rolname FROM pg_roles WHERE rolname = ANY(%s)', [list(API_ROLES)])
            roles = [row[0] for row in cur.fetchall()]
            for role in roles:
                cur.execute(f'REVOKE ALL ON ALL TABLES IN SCHEMA public FROM {role}')
                cur.execute(f'REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM {role}')
                cur.execute(
                    f'ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM {role}'
                )
                cur.execute(
                    f'ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM {role}'
                )
        self.stdout.write(
            f'RLS on for {len(tables)} tables; API roles revoked: {", ".join(roles) or "none"}'
        )
