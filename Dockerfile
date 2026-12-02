FROM eclipse-temurin:17-jdk-jammy AS compilacao
WORKDIR /app
COPY src/main/java src/main/java
COPY backend/ConsultaCatalogo.java backend/compilar.sh backend/
RUN bash backend/compilar.sh

FROM python:3.12-slim-bookworm
RUN apt-get update && apt-get install -y --no-install-recommends openjdk-17-jre-headless && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY backend/requirements.txt backend/
RUN pip install --no-cache-dir -r backend/requirements.txt
COPY --from=compilacao /app/build/classes build/classes
COPY backend backend
COPY frontend frontend
COPY dados dados
RUN useradd --system --create-home aplicativo && install -d -o aplicativo -g aplicativo /app/var
USER aplicativo
CMD ["sh","-c","exec gunicorn --bind 0.0.0.0:${PORT:-8000} --workers 2 --threads 2 'backend.app:criar()'"]
