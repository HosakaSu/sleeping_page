# syntax=docker/dockerfile:1
FROM python:3.12-slim AS data
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY sleep_page/ sleep_page/
COPY config.yml garmin_sleep_dates.json ./
COPY src/static/sleeps.json src/static/sleeps.json
COPY assets/ assets/
ARG SYNC_TYPE=none
RUN --mount=type=secret,id=garmin,env=GARMIN_SECRET_STRING \
    --mount=type=secret,id=sleep_json \
    --mount=type=tmpfs,target=/app/SLEEP_OUT \
    set -eu; \
    case "$SYNC_TYPE" in \
      none) exit 0 ;; \
      only_json) cp /run/secrets/sleep_json SLEEP_OUT/import.json; python sleep_page/json_sync.py ;; \
      garmin) python sleep_page/garmin_sleep_sync.py "${GARMIN_SECRET_STRING:?}" ;; \
      garmin_cn) python sleep_page/garmin_sleep_sync.py "${GARMIN_SECRET_STRING:?}" --is-cn ;; \
      *) echo "Unknown SYNC_TYPE: $SYNC_TYPE" >&2; exit 1 ;; \
    esac; \
    for type in github grid circular year_summary; do \
      python sleep_page/gen_sleep_svg.py --from-db --type "$type"; \
    done

FROM node:22-bookworm-slim AS frontend
WORKDIR /app
COPY package.json pnpm-lock.yaml ./
RUN corepack enable pnpm && COREPACK_ENABLE_DOWNLOAD_PROMPT=0 pnpm install --frozen-lockfile
COPY . .
COPY --from=data /app/src/static/sleeps.json src/static/sleeps.json
RUN COREPACK_ENABLE_DOWNLOAD_PROMPT=0 pnpm run build

FROM nginx:alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=frontend /app/dist/ /usr/share/nginx/html/
COPY --from=data /app/assets/ /usr/share/nginx/html/assets/
