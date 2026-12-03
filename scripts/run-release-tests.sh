#!/usr/bin/env bash
# ==============================================================================
# Script: run-release-tests.sh
# Propósito: Ejecutar pruebas unitarias, de integración y smoke tests en el
#            entorno de liberación antes de autorizar el despliegue.
# ==============================================================================
set -euo pipefail

TEST_PORT="${TEST_PORT:-3001}"
BASE_URL="http://127.0.0.1:${TEST_PORT}"
SERVER_PID=""

cleanup() {
  if [ -n "$SERVER_PID" ] && kill -0 "$SERVER_PID" 2>/dev/null; then
    echo "Deteniendo servidor temporal de pruebas (PID: $SERVER_PID)..."
    kill "$SERVER_PID" || true
  fi
}
trap cleanup EXIT

echo "============================================================"
echo "[1/3] Ejecutando suite de pruebas unitarias e integración..."
echo "============================================================"
npm test

echo ""
echo "============================================================"
echo "[2/3] Levantando servicio en entorno de liberación (puerto ${TEST_PORT})..."
echo "============================================================"
PORT="${TEST_PORT}" NODE_ENV=staging node src/server.js &
SERVER_PID=$!

# Esperar a que el servicio responda
for i in $(seq 1 15); do
  if curl -fsS "${BASE_URL}/health" >/dev/null 2>&1; then
    echo "Servicio disponible en intento ${i}."
    break
  fi
  sleep 1
done

echo ""
echo "============================================================"
echo "[3/3] Ejecutando Smoke Tests contra endpoints críticos..."
echo "============================================================"
echo "-> GET /health"
curl -fsS "${BASE_URL}/health" | grep -q '"status":"ok"'
echo "   OK"

echo "-> GET /metrics"
curl -fsS "${BASE_URL}/metrics" | grep -q '"service":"novatasks-api"'
echo "   OK"

echo "-> GET /api/tasks"
curl -fsS "${BASE_URL}/api/tasks" | grep -q '"total":2'
echo "   OK"

echo ""
echo "[OK] Todas las pruebas en el entorno de liberación pasaron exitosamente."
