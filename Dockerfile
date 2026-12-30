FROM node:24-slim AS frontend
WORKDIR /build
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PORT=8000 \
    PUBLIC_MODE=true \
    STATIC_DIR=/srv/static \
    ALLOWED_ORIGINS=http://localhost:8000
WORKDIR /srv
COPY backend/requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt \
    && useradd --system --no-create-home sarjai
COPY backend/app ./app
COPY --from=frontend /build/dist ./static
USER sarjai
EXPOSE 8000
# Oturumlar bellekte tutulduğu için tek süreç çalışır.
CMD ["sh", "-c", "exec uvicorn app.main:app --host 0.0.0.0 --port \"$PORT\" --workers 1 --no-proxy-headers --ws-max-size 4096 --no-server-header"]
