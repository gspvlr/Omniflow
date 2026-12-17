#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ENV_FILE="${ENV_FILE:-/opt/omniflow/.env}"
COMPOSE="docker compose --env-file ${ENV_FILE} -f ${DIR}/compose.prod.yml"

if [[ ! -f "${ENV_FILE}" ]]; then
  echo "Arquivo ${ENV_FILE} não encontrado. Copie deploy/.env.exemplo e preencha os segredos." >&2
  exit 1
fi

MODO="build"
NOVA_TAG=""
if [[ "${1:-}" == "--pull" ]]; then
  MODO="pull"
  NOVA_TAG="${2:-}"
  if [[ -z "${NOVA_TAG}" ]]; then
    echo "Uso: $0 --pull <tag>" >&2
    exit 1
  fi
fi

TAG_ANTERIOR="$(grep -E '^TAG=' "${ENV_FILE}" | cut -d= -f2- || true)"

if [[ "${MODO}" == "pull" ]]; then
  sed -i "s/^TAG=.*/TAG=${NOVA_TAG}/" "${ENV_FILE}"
  ${COMPOSE} pull api web cloudflared
else
  ${COMPOSE} build api web
fi

${COMPOSE} up -d db
${COMPOSE} run --rm migrar
${COMPOSE} up -d --remove-orphans api web cloudflared

for i in $(seq 1 20); do
  if curl -fsS http://172.30.0.10/api/saude >/dev/null 2>&1; then
    echo "Deploy concluído e /api/saude respondeu OK."
    exit 0
  fi
  sleep 2
done

echo "Falha na verificação de /api/saude após subida." >&2
if [[ "${MODO}" == "pull" && -n "${TAG_ANTERIOR}" ]]; then
  echo "Voltando para TAG=${TAG_ANTERIOR}..." >&2
  sed -i "s/^TAG=.*/TAG=${TAG_ANTERIOR}/" "${ENV_FILE}"
  ${COMPOSE} pull api web
  ${COMPOSE} up -d --remove-orphans api web
fi
exit 1
