# NovaTasks API — Práctica: Manejo de Scripts (CI/CD)

Repositorio configurado para el caso de estudio de **Liberación y Despliegue Continuo (CI/CD)** usando **GitHub Actions**, **Docker** y despliegue en **Render / Vercel**.

## Estructura del Repositorio

```text
.
├── .github/
│   └── workflows/
│       └── ci-cd.yml                 # Script del flujo de trabajo (pipeline)
├── docs/
│   ├── caso-de-estudio-cicd.md       # Documento del caso de estudio (Markdown)
│   └── Manejo_de_Scripts_Caso_de_Estudio.docx  # Documento Word listo para entregar
├── scripts/
│   ├── setup-release-env.sh          # Script para la generación del entorno de liberación
│   ├── run-release-tests.sh          # Script de pruebas en el entorno de liberación
│   └── deploy.sh                     # Script para la generación del despliegue
├── src/
│   ├── app.js                        # API REST (endpoints /health, /metrics, /api/tasks)
│   └── server.js                     # Punto de entrada HTTP
├── tests/
│   └── app.test.js                   # Pruebas unitarias y de integración
├── Dockerfile                        # Contenedor del entorno de liberación y producción
├── docker-compose.yml                # Orquestación local del entorno de liberación
├── render.yaml                       # Infraestructura como código para Render
├── vercel.json                       # Configuración de despliegue para Vercel
├── .env.example                      # Plantilla de variables de entorno
└── package.json                      # Manifiesto del proyecto Node.js
```

## Ejecución Local

```bash
# 1. Validar sintaxis
npm run lint

# 2. Ejecutar pruebas automatizadas
npm test

# 3. Iniciar servidor
npm start
```

## Vinculación de GitHub Actions con el Entorno de Despliegue

Para activar el despliegue real en producción, configura los siguientes **Secrets** en tu repositorio de GitHub (`Settings > Secrets and variables > Actions`):

| Secret | Descripción |
|---|---|
| `RENDER_DEPLOY_HOOK_URL` | URL del Deploy Hook generado en Render para el servicio `novatasks-api`. |
| `PRODUCTION_HEALTH_URL` | URL pública del endpoint `/health` (ej. `https://novatasks-api.onrender.com/health`). |
| `VERCEL_TOKEN` *(opcional)* | Token de Vercel si se elige `DEPLOY_TARGET=vercel`. |
