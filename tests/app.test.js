const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { createApp, resetState } = require('../src/app');

let server;
let baseUrl;

before(async () => {
  server = createApp();
  await new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      baseUrl = `http://127.0.0.1:${port}`;
      resolve();
    });
  });
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
});

beforeEach(() => {
  resetState();
});

describe('NovaTasks API - Pruebas en entorno de liberación', () => {
  it('GET /health responde 200 con estado ok', async () => {
    const res = await fetch(`${baseUrl}/health`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.status, 'ok');
    assert.equal(body.service, 'novatasks-api');
  });

  it('GET /metrics expone métricas de monitoreo', async () => {
    const res = await fetch(`${baseUrl}/metrics`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.service, 'novatasks-api');
    assert.ok(typeof body.requests.total === 'number');
    assert.ok(typeof body.memoryMB === 'number');
  });

  it('GET /api/tasks devuelve la lista inicial de tareas', async () => {
    const res = await fetch(`${baseUrl}/api/tasks`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.total, 2);
    assert.equal(body.data.length, 2);
  });

  it('POST /api/tasks crea una nueva tarea y valida campos obligatorios', async () => {
    const badRes = await fetch(`${baseUrl}/api/tasks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({})
    });
    assert.equal(badRes.status, 400);

    const okRes = await fetch(`${baseUrl}/api/tasks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Probar despliegue continuo', priority: 'high' })
    });
    assert.equal(okRes.status, 201);
    const created = await okRes.json();
    assert.equal(created.data.title, 'Probar despliegue continuo');
    assert.equal(created.data.priority, 'high');
  });

  it('PATCH y DELETE /api/tasks/:id actualizan y eliminan tareas correctamente', async () => {
    const patchRes = await fetch(`${baseUrl}/api/tasks/2`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'done' })
    });
    assert.equal(patchRes.status, 200);
    const patched = await patchRes.json();
    assert.equal(patched.data.status, 'done');

    const delRes = await fetch(`${baseUrl}/api/tasks/2`, { method: 'DELETE' });
    assert.equal(delRes.status, 200);

    const notFound = await fetch(`${baseUrl}/api/tasks/999`, { method: 'DELETE' });
    assert.equal(notFound.status, 404);
  });
});
