const { test } = require('node:test');
const assert = require('node:assert/strict');
process.env.API_RATE_LIMIT_MAX = '3';
const express = require('express');
const { apiBoundaryLimiter } = require('../src/server/middleware');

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
