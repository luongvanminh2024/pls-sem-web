"""Write the API's OpenAPI document to a file (step D0.13).

The web app generates its TypeScript types from it (`npm run api:types` in apps/web), so a field
renamed here breaks `npm run typecheck` there instead of failing at run time.
"""

import json
from pathlib import Path
from typing import Any

from django.core.management.base import BaseCommand, CommandParser

from config.api import api

DEFAULT_OUTPUT = (
    Path(__file__).resolve().parents[5] / 'packages' / 'schemas' / 'api' / 'openapi.json'
)


class Command(BaseCommand):
    """`python manage.py export_openapi [--output PATH]`."""

    help = 'Write the OpenAPI document of /api to packages/schemas/api/openapi.json'

    def add_arguments(self, parser: CommandParser) -> None:
        """Optional output path."""
        parser.add_argument('--output', type=Path, default=DEFAULT_OUTPUT)

    def handle(self, *args: Any, **options: Any) -> None:
        """Export with stable key order so the file only changes when the API does."""
        schema = api.get_openapi_schema(path_prefix='/api/')
        output: Path = options['output']
        output.parent.mkdir(parents=True, exist_ok=True)
        output.write_text(
            json.dumps(schema, indent=2, sort_keys=True) + '\n', encoding='utf-8', newline='\n'
        )
        self.stdout.write(f'OpenAPI written to {output}')
