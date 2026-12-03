# Práctica: Manejo de Scripts — Liberación y Despliegue Continuo (CI/CD)

**Alumno:** Carlos Olaya Gutiérrez  
**Grupo:** 10° A  
**Matrícula:** 3523110786  
**Materia / Actividad:** Manejo de Scripts  
**Docente:** Julieta E. H. Guzmán  
**Caso de Estudio:** NovaTasks API (Servicio REST de Gestión de Tareas y Pedidos para PyMEs)  
**Repositorio:** `https://github.com/CharlyLP04/practica-manejo-scripts-cicd`

---

## 1. Descripción del Caso de Estudio

**NovaTasks API** es un microservicio REST desarrollado en **Node.js 20** orientado a pequeñas y medianas empresas (PyMEs) que requieren coordinar tareas operativas y seguimiento de pedidos en tiempo real. Anteriormente, el equipo realizaba despliegues manuales copiando archivos al servidor y reiniciando el proceso, lo que provocaba errores de configuración, tiempos de inactividad inesperados y falta de trazabilidad entre el código fuente y la versión en producción.

Para resolver estos problemas, se diseñó e implementó un **flujo de trabajo automatizado de Liberación y Despliegue Continuo (CI/CD)** basado en **GitHub Actions**, **Docker** y despliegue automatizado en **Render / Vercel**, respaldado por scripts modulares versionados dentro del mismo repositorio.

---

## 2. Justificación del Flujo de Trabajo (Pipeline) para la Liberación y Despliegue Continuo

El pipeline implementado en `.github/workflows/ci-cd.yml` se divide en tres etapas secuenciales con compuertas de calidad (*quality gates*):

1. **Etapa 1 — Generación del entorno de liberación (`release-environment`):**
   - Ejecuta `scripts/setup-release-env.sh`.
   - Valida versiones de Node.js y npm, genera la configuración base `.env`, ejecuta verificación sintáctica (`npm run lint`) y construye una imagen Docker reproducible (`novatasks-api:<commit-sha>`).
   - **Justificación:** Garantiza paridad entre desarrollo, pruebas y producción (*build once, run anywhere*), eliminando el problema clásico de *"en mi máquina sí funciona"*.

2. **Etapa 2 — Pruebas en el entorno de liberación (`release-tests`):**
   - Ejecuta `scripts/run-release-tests.sh` (depende de que la Etapa 1 finalice con éxito).
   - Corre la suite automatizada de pruebas unitarias e integración (`npm test`), levanta el servicio en modo `staging` y ejecuta *smoke tests* HTTP contra `/health`, `/metrics` y `/api/tasks`.
   - **Justificación:** Detecta regresiones funcionales y errores de arranque antes de que el código llegue a los usuarios finales. Si una sola prueba falla, el pipeline se detiene automáticamente.

3. **Etapa 3 — Despliegue continuo a producción (`deploy-production`):**
   - Ejecuta `scripts/deploy.sh` únicamente en eventos `push` sobre la rama `main` y solo si la Etapa 2 pasó al 100%.
   - Dispara el despliegue en **Render** (vía *Deploy Hook*) o **Vercel** (vía CLI) y realiza una verificación de salud post-despliegue contra `PRODUCTION_HEALTH_URL`.
   - **Justificación:** Reduce el riesgo humano, acelera el *time-to-market* y asegura que cada cambio en `main` quede validado en producción con trazabilidad por commit.

---

## 3. Entorno Requerido para la Liberación y Despliegue Continuo

### 3.1 Entorno de Ejecución del Pipeline (CI Runner)
| Componente | Especificación Mínima | Propósito |
|---|---|---|
| Sistema Operativo | Ubuntu Latest (24.04 LTS) | Runner administrado por GitHub Actions |
| Runtime | Node.js 20.x LTS y npm 10.x | Ejecución de aplicación y pruebas nativas |
| Contenedores | Docker Engine 24+ / Docker Compose | Empaquetado inmutable del entorno de liberación |
| Utilidades CLI | `bash`, `curl`, `git` | Ejecución de scripts y *smoke tests* |

### 3.2 Entornos Lógicos y Estrategia de Ramas
- **Desarrollo (`develop` / ramas `feature/*`):** Ejecuta Etapas 1 y 2 en cada `push` o `pull_request` sin tocar producción.
- **Liberación / Staging (efímero en CI y `docker-compose.yml`):** Aísla la ejecución con `NODE_ENV=staging` para validar endpoints críticos antes de liberar.
- **Producción (`main`):** Entorno protegido en GitHub (`environment: production`), vinculado a Render/Vercel con `NODE_ENV=production` y monitoreo activo en `/health`.

---

## 4. Niveles de Servicio Acordados (SLA, SLO y SLI)

Para garantizar la confiabilidad de **NovaTasks API**, se establecen los siguientes acuerdos de nivel de servicio:

| Indicador (SLI) | Objetivo Interno (SLO) | Acuerdo Comprometido (SLA) | Acción Correctiva |
|---|---|---|---|
| **Disponibilidad mensual** | 99.90% (~43 min/mes máx. de caída) | 99.50% (~3.6 h/mes máx. de caída) | Rollback inmediato a la imagen/commit anterior |
| **Latencia promedio (p95)** | ≤ 150 ms en `/api/tasks` | ≤ 300 ms | Escalamiento vertical u horizontal de instancias |
| **Tasa de errores HTTP 5xx** | < 0.5% del total de peticiones | < 1.0% | Bloqueo de nuevos despliegues y revisión de logs |
| **Tiempo de recuperación (MTTR / RTO)** | ≤ 15 minutos | ≤ 30 minutos | Re-despliegue automático desde último release estable |
| **Ventana de mantenimiento** | Domingos 02:00–04:00 (hora local) | Notificación con 48 h de anticipación | Despliegues sin caída (*zero-downtime*) vía health checks |

---

## 5. Métricas para el Monitoreo de la Aplicación

El monitoreo se estructura en dos dimensiones complementarias:

### 5.1 Métricas Operacionales (Observabilidad en Tiempo Real)
Expuestas directamente por la aplicación en `GET /health` y `GET /metrics`:
- **Disponibilidad (`status: "ok"`, `uptimeSeconds`):** Verificada periódicamente por Docker `HEALTHCHECK` y el balanceador de Render.
- **Volumen de tráfico (`requests.total`, `requests.byStatus`):** Conteo de peticiones agrupadas por código HTTP (2xx, 4xx, 5xx).
- **Tasa de error (`requests.errorRatePercent`):** Porcentaje de respuestas 5xx. **Umbral de alerta:** > 1%.
- **Latencia promedio (`requests.avgLatencyMs` y header `X-Response-Time-Ms`):** Tiempo de respuesta en milisegundos. **Umbral de alerta:** > 250 ms sostenido por 5 minutos.
- **Consumo de memoria (`memoryMB`):** Memoria RSS del proceso Node.js. **Umbral de alerta:** > 80% del límite del contenedor.

### 5.2 Métricas del Pipeline (Métricas DORA)
- **Frecuencia de despliegue:** Múltiples veces por semana (automatizado en cada merge a `main`).
- **Lead Time for Changes:** < 10 minutos desde el commit hasta producción.
- **Change Failure Rate:** < 5% gracias a las pruebas obligatorias en `scripts/run-release-tests.sh`.
- **Time to Restore Service (MTTR):** < 15 minutos mediante reversión de commit en Git.

---

## 6. Parámetros de Configuración de las Herramientas Utilizadas

### 6.1 GitHub Actions (`.github/workflows/ci-cd.yml`)
- **Disparadores (`on`):** `push` en `main` y `develop`, `pull_request` hacia `main`, y `workflow_dispatch` para ejecución manual.
- **Permisos:** `contents: read` (principio de mínimo privilegio).
- **Variables de entorno:** `NODE_VERSION="20"`, `APP_NAME="novatasks-api"`.
- **Secrets requeridos en GitHub:**
  - `RENDER_DEPLOY_HOOK_URL`: Webhook seguro para iniciar despliegue en Render.
  - `PRODUCTION_HEALTH_URL`: Endpoint público `/health` para verificación post-despliegue.
  - `VERCEL_TOKEN` *(alternativo)*: Token de autenticación si `DEPLOY_TARGET=vercel`.

### 6.2 Docker (`Dockerfile` y `docker-compose.yml`)
- **Imagen base:** `node:20-alpine` (superficie de ataque reducida y peso mínimo).
- **Seguridad:** Ejecución con usuario sin privilegios (`USER node`).
- **Healthcheck:** `wget -qO- http://127.0.0.1:3000/health` cada 30s, timeout 5s, 3 reintentos.
- **Puerto expuesto:** `3000`.

### 6.3 Plataforma de Despliegue (`render.yaml` / `vercel.json`)
- **Render:** Servicio web tipo `docker`, rama `main`, `healthCheckPath: /health`, `autoDeploy: false` (el despliegue lo controla exclusivamente el pipeline CI/CD tras pasar las pruebas).
- **Vercel (alternativo):** Runtime `@vercel/node` apuntando a `src/server.js`.

---

## 7. Inventario de Scripts Entregados en el Repositorio

| Archivo | Función en la Práctica |
|---|---|
| `.github/workflows/ci-cd.yml` | **Script del flujo de trabajo (pipeline)** que orquesta las 3 etapas en GitHub Actions. |
| `scripts/setup-release-env.sh` | **Script para la generación del entorno de liberación** (valida Node/npm, prepara `.env`, ejecuta lint y construye la imagen Docker). |
| `scripts/run-release-tests.sh` | **Script de pruebas en el entorno de liberación** (ejecuta pruebas unitarias/integración y *smoke tests* HTTP en vivo). |
| `scripts/deploy.sh` | **Script para la generación del despliegue** (dispara el despliegue en Render/Vercel y valida `/health` en producción). |
