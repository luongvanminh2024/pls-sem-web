# apps/api for local runs with docker compose (infra/docker-compose.yml).
# Vercel does not use this file: it installs requirements.txt itself (D0.15).
FROM python:3.14.11-slim-trixie

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1

WORKDIR /app
COPY requirements.txt .
RUN pip install -r requirements.txt

COPY . .

# Run as a non-root user.
RUN useradd --create-home --uid 10001 app
USER app

EXPOSE 8000
# Apply migrations, then serve. Development server only (DEBUG on); production runs on Vercel.
CMD ["sh", "-c", "python manage.py migrate --noinput && exec python manage.py runserver 0.0.0.0:8000"]
