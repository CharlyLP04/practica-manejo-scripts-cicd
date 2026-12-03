#!/usr/bin/env bash
# ==============================================================================
# Script: setup-release-env.sh
# Propósito: Generar y preparar el entorno de liberación (staging/release)
# ==============================================================================
set -euo pipefail

APP_NAME="${APP_NAME:-novatasks-api}"
RELEASE_TAG="${RELEASE_TAG:-1.0.0}"
USE_DOCKER="${USE_DOCKER:-true}"

echo "============================================================"
echo "[1/4] Verificando herramientas del entorno de liberación..."
echo "============================================================"
command -v node >/dev/null 2>&1 || { echo "ERROR: Node.js no está instalado."; exit 1; }
echo "Node.js: $(node -v)"
echo "npm:     $(npm -v)"

echo ""
echo "[2/4] Generando archivo .env de liberación si no existe..."
if [ ! -f ".env" ] && [ -f ".env.example" ]; then
  cp .env.example .env
  echo "Archivo .env creado desde .env.example"
else
  echo "Archivo .env ya presente o sin plantilla."
fi

echo ""
echo "[3/4] Validando sintaxis del código fuente (lint)..."
npm run lint

echo ""
echo "[4/4] Construyendo artefacto de liberación..."
if [ "$USE_DOCKER" = "true" ] && command -v docker >/dev/null 2>&1; then
  echo "Construyendo imagen Docker: ${APP_NAME}:${RELEASE_TAG}"
  docker build -t "${APP_NAME}:${RELEASE_TAG}" -t "${APP_NAME}:latest" .
  echo "Imagen Docker generada correctamente."
else
  echo "Docker no disponible o deshabilitado; preparando paquete local en ./dist"
  rm -rf dist
  mkdir -p dist
  cp -r src package.json dist/
  echo "Artefacto local generado en ./dist"
fi

echo ""
echo "[OK] Entorno de liberación generado exitosamente."
