const { test } = require('node:test');
const assert = require('node:assert/strict');
process.env.API_RATE_LIMIT_MAX = '3';
process.env.DATA_RATE_LIMIT_MAX = '3';
const express = require('express');
const { apiBoundaryLimiter, dataRateLimiter, navigationRateLimiter } = require('../src/server/middleware');

test('API boundary rate limits every route and returns a structured 429', async () => {
    const app = express();
    app.use('/api', apiBoundaryLimiter);
    app.get('/api/health', (_req, res) => res.json({ ok: true }));
    app.get('/api/settings', (_req, res) => res.json({ ok: true }));
    const server = await new Promise(resolve => { const instance = app.listen(0, '127.0.0.1', () => resolve(instance)); });
    try {
        const base = `http://127.0.0.1:${server.address().port}`;
        for (const route of ['health','settings','health']) assert.equal((await fetch(`${base}/api/${route}`)).status, 200);
        const response = await fetch(`${base}/api/settings`);
        assert.equal(response.status, 429);
        assert.deepEqual(await response.json(), { error: 'TOO_MANY_REQUESTS' });
    } finally { await new Promise(resolve => server.close(resolve)); }
});

test('SPA navigation and protected data operations have separate rate-limit budgets', async () => {
    const app = express();
    app.get('/tasks/:id', navigationRateLimiter, (_req, res) => res.type('html').send('<title>Task</title>'));
    app.get('/api/settings/theme', dataRateLimiter, (_req, res) => res.json({ theme: 'light' }));
    const server = await new Promise(resolve => { const instance = app.listen(0, '127.0.0.1', () => resolve(instance)); });
    try {
        const base = `http://127.0.0.1:${server.address().port}`;
        for (let i = 0; i < 3; i++) assert.equal((await fetch(base+'/tasks/fixture')).status, 200);
        assert.equal((await fetch(base+'/tasks/fixture')).status, 429);
        for (let i = 0; i < 3; i++) assert.equal((await fetch(base+'/api/settings/theme')).status, 200);
        assert.equal((await fetch(base+'/api/settings/theme')).status, 429);
    } finally { await new Promise(resolve => server.close(resolve)); }
});
