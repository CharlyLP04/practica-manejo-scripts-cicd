#!/usr/bin/env bash
# ==============================================================================
# Script: deploy.sh
# Propósito: Ejecutar el despliegue continuo hacia producción (Render o Vercel)
#            y verificar la disponibilidad post-despliegue (health check).
# ==============================================================================
set -euo pipefail

DEPLOY_TARGET="${DEPLOY_TARGET:-render}"
RELEASE_VERSION="${GITHUB_SHA:-local-$(date +%Y%m%d%H%M%S)}"
PRODUCTION_HEALTH_URL="${PRODUCTION_HEALTH_URL:-}"

echo "============================================================"
echo "Iniciando despliegue continuo"
echo "Destino:  ${DEPLOY_TARGET}"
echo "Versión:  ${RELEASE_VERSION}"
echo "============================================================"

if [ "$DEPLOY_TARGET" = "render" ]; then
  if [ -z "${RENDER_DEPLOY_HOOK_URL:-}" ]; then
    echo "AVISO: RENDER_DEPLOY_HOOK_URL no está definida."
    echo "Ejecutando en modo simulación (dry-run) para validación del pipeline."
  else
    echo "Disparando Deploy Hook en Render..."
    HTTP_STATUS=$(curl -sS -o /tmp/render_deploy.log -w "%{http_code}" -X POST "${RENDER_DEPLOY_HOOK_URL}")
    echo "Respuesta HTTP de Render: ${HTTP_STATUS}"
    if [ "$HTTP_STATUS" -lt 200 ] || [ "$HTTP_STATUS" -ge 300 ]; then
      echo "ERROR: Falló el disparo del despliegue en Render."
      cat /tmp/render_deploy.log
      exit 1
    fi
  fi
elif [ "$DEPLOY_TARGET" = "vercel" ]; then
  if [ -z "${VERCEL_TOKEN:-}" ]; then
    echo "AVISO: VERCEL_TOKEN no está definido. Ejecutando en modo simulación (dry-run)."
  else
    echo "Desplegando en Vercel con CLI..."
    npx --yes vercel@latest --prod --yes --token="${VERCEL_TOKEN}"
  fi
else
  echo "ERROR: DEPLOY_TARGET no soportado: ${DEPLOY_TARGET} (usa 'render' o 'vercel')."
  exit 1
fi

# Verificación post-despliegue (Smoke Test en producción)
if [ -n "${PRODUCTION_HEALTH_URL}" ]; then
  echo ""
  echo "Verificando salud del servicio en producción: ${PRODUCTION_HEALTH_URL}"
  for i in $(seq 1 10); do
    if curl -fsS "${PRODUCTION_HEALTH_URL}" | grep -q '"status":"ok"'; then
      echo "[OK] Servicio verificado y saludable en producción."
      exit 0
    fi
    echo "Esperando disponibilidad... intento ${i}/10"
    sleep 5
  done
  echo "ERROR: El servicio no respondió correctamente tras el despliegue."
  exit 1
fi

echo "[OK] Script de despliegue finalizado."
