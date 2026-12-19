FROM python:3.12-alpine

ENV TZ=Europe/Madrid PYTHONUNBUFFERED=1
WORKDIR /app

COPY app/ /app/

EXPOSE 8080
HEALTHCHECK --interval=10s --timeout=3s --start-period=2s CMD wget -qO- http://127.0.0.1:8080/healthz || exit 1
CMD ["python3", "/app/server.py"]
