FROM mcr.microsoft.com/playwright/python:v1.52.0-noble

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PORT=8000

WORKDIR /app

# Install Gujarati fallback fonts in case CDN is slow inside the container
RUN apt-get update && apt-get install -y --no-install-recommends \
    fonts-noto-core \
    fonts-lohit-gujr \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --upgrade pip && pip install -r requirements.txt

# Chromium is pre-installed in the official Playwright image; ensure link integrity
RUN playwright install chromium

COPY app ./app

EXPOSE 8000

CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
