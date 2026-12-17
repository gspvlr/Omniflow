#!/usr/bin/env bash
set -euo pipefail

DESTINO="${BACKUP_DIR:-/opt/omniflow/backups}"
ENV_FILE="${ENV_FILE:-/opt/omniflow/.env}"
DATA="$(date +%Y%m%d-%H%M%S)"
DIA_SEMANA="$(date +%u)"

mkdir -p "${DESTINO}/diario" "${DESTINO}/semanal"
chmod 700 "${DESTINO}"

ARQUIVO="${DESTINO}/diario/omniflow-${DATA}.dump"
docker exec omniflow-db pg_dump -U omniflow -d omniflow -Fc > "${ARQUIVO}"
chmod 600 "${ARQUIVO}"

if [[ "${DIA_SEMANA}" == "7" ]]; then
  cp "${ARQUIVO}" "${DESTINO}/semanal/omniflow-${DATA}.dump"
  chmod 600 "${DESTINO}/semanal/omniflow-${DATA}.dump"
fi

find "${DESTINO}/diario" -type f -name 'omniflow-*.dump' -mtime +7 -delete
find "${DESTINO}/semanal" -type f -name 'omniflow-*.dump' -mtime +28 -delete

if [[ -f "${ENV_FILE}" ]]; then
  R2_DESTINO="$(grep -E '^R2_DESTINO=' "${ENV_FILE}" | cut -d= -f2- || true)"
  if [[ -n "${R2_DESTINO}" ]] && command -v rclone >/dev/null 2>&1; then
    rclone copy "${ARQUIVO}" "${R2_DESTINO}"
  fi
fi

echo "Backup gravado em ${ARQUIVO}"
