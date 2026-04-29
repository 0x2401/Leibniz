FROM node:22-alpine AS frontend
WORKDIR /build
COPY package.json package-lock.json* ./
RUN npm install
COPY frontend ./frontend
COPY vite.config.ts tsconfig.json ./
RUN npm run build

FROM python:3.13-slim
WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1
ENV RSS_READER_DB=/data/rss_reader.db
COPY backend/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY backend/ .
COPY --from=frontend /build/static ./static
EXPOSE 3000
RUN mkdir -p /data
CMD ["gunicorn", "--bind", "0.0.0.0:3000", "app:app"]
