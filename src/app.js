const http = require('node:http');
const { URL } = require('node:url');

const APP_VERSION = process.env.APP_VERSION || '1.0.0';
const NODE_ENV = process.env.NODE_ENV || 'development';

// Estado en memoria para el caso de estudio
let nextId = 3;
let tasks = [
  { id: 1, title: 'Configurar pipeline CI/CD en GitHub Actions', status: 'done', priority: 'high' },
  { id: 2, title: 'Validar métricas de monitoreo en producción', status: 'pending', priority: 'medium' }
];

// Métricas operacionales en memoria
const metrics = {
  startedAt: Date.now(),
  totalRequests: 0,
  totalErrors: 0,
  totalLatencyMs: 0,
  statusCounts: {}
};

function resetState() {
  nextId = 3;
  tasks = [
    { id: 1, title: 'Configurar pipeline CI/CD en GitHub Actions', status: 'done', priority: 'high' },
    { id: 2, title: 'Validar métricas de monitoreo en producción', status: 'pending', priority: 'medium' }
  ];
}

function sendJson(res, statusCode, payload, startTime) {
  const durationMs = Number((process.hrtime.bigint() - startTime) / 1000000n);
  metrics.totalRequests += 1;
  metrics.totalLatencyMs += durationMs;
  metrics.statusCounts[statusCode] = (metrics.statusCounts[statusCode] || 0) + 1;
  if (statusCode >= 500) {
    metrics.totalErrors += 1;
  }

  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'X-App-Version': APP_VERSION,
    'X-Response-Time-Ms': String(durationMs)
  });
  res.end(JSON.stringify(payload));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
      if (body.length > 1e6) {
        reject(new Error('Payload demasiado grande'));
      }
    });
    req.on('end', () => {
      if (!body) return resolve({});
      try {
        resolve(JSON.parse(body));
      } catch {
        reject(new Error('JSON inválido'));
      }
    });
    req.on('error', reject);
  });
}

function createApp() {
  return http.createServer(async (req, res) => {
    const startTime = process.hrtime.bigint();
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const { pathname } = url;
    const method = req.method.toUpperCase();

    try {
      // Health check endpoint (usado por SLA, Render/Vercel y smoke tests)
      if (method === 'GET' && pathname === '/health') {
        return sendJson(res, 200, {
          status: 'ok',
          service: 'novatasks-api',
          version: APP_VERSION,
          environment: NODE_ENV,
          uptimeSeconds: Math.floor((Date.now() - metrics.startedAt) / 1000),
          timestamp: new Date().toISOString()
        }, startTime);
      }

      // Metrics endpoint (métricas de monitoreo de la aplicación)
      if (method === 'GET' && pathname === '/metrics') {
        const avgLatencyMs = metrics.totalRequests > 0
          ? Number((metrics.totalLatencyMs / metrics.totalRequests).toFixed(2))
          : 0;
        const errorRate = metrics.totalRequests > 0
          ? Number(((metrics.totalErrors / metrics.totalRequests) * 100).toFixed(2))
          : 0;

        return sendJson(res, 200, {
          service: 'novatasks-api',
          version: APP_VERSION,
          uptimeSeconds: Math.floor((Date.now() - metrics.startedAt) / 1000),
          requests: {
            total: metrics.totalRequests,
            errors5xx: metrics.totalErrors,
            errorRatePercent: errorRate,
            avgLatencyMs,
            byStatus: metrics.statusCounts
          },
          memoryMB: Number((process.memoryUsage().rss / 1024 / 1024).toFixed(2))
        }, startTime);
      }

      // Listar tareas
      if (method === 'GET' && pathname === '/api/tasks') {
        return sendJson(res, 200, { data: tasks, total: tasks.length }, startTime);
      }

      // Crear tarea
      if (method === 'POST' && pathname === '/api/tasks') {
        const body = await readBody(req);
        if (!body.title || typeof body.title !== 'string' || !body.title.trim()) {
          return sendJson(res, 400, { error: 'El campo "title" es obligatorio.' }, startTime);
        }
        const task = {
          id: nextId++,
          title: body.title.trim(),
          status: body.status || 'pending',
          priority: body.priority || 'medium'
        };
        tasks.push(task);
        return sendJson(res, 201, { data: task }, startTime);
      }

      // Actualizar tarea
      const taskMatch = pathname.match(/^\/api\/tasks\/(\d+)$/);
      if (taskMatch && method === 'PATCH') {
        const id = Number(taskMatch[1]);
        const task = tasks.find((t) => t.id === id);
        if (!task) {
          return sendJson(res, 404, { error: 'Tarea no encontrada.' }, startTime);
        }
        const body = await readBody(req);
        if (body.title) task.title = String(body.title).trim();
        if (body.status) task.status = String(body.status);
        if (body.priority) task.priority = String(body.priority);
        return sendJson(res, 200, { data: task }, startTime);
      }

      // Eliminar tarea
      if (taskMatch && method === 'DELETE') {
        const id = Number(taskMatch[1]);
        const index = tasks.findIndex((t) => t.id === id);
        if (index === -1) {
          return sendJson(res, 404, { error: 'Tarea no encontrada.' }, startTime);
        }
        const [removed] = tasks.splice(index, 1);
        return sendJson(res, 200, { deleted: removed }, startTime);
      }

      return sendJson(res, 404, { error: 'Ruta no encontrada.' }, startTime);
    } catch (err) {
      const status = err.message === 'JSON inválido' ? 400 : 500;
      return sendJson(res, status, { error: err.message }, startTime);
    }
  });
}

module.exports = { createApp, resetState };
