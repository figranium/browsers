'use strict';
const assert = require('node:assert/strict');
const { requireApiKey, requireApiPermission } = require('../src/server/middleware');
const { internalRunHeader } = require('../src/server/internal-run');
async function attempt({ ip='127.0.0.1', remote='127.0.0.1', token='1', path='/api/tasks/fixture/api', method='POST' } = {}) {
    const req = { ip, socket: { remoteAddress: remote }, method, path, params: { id: 'fixture' }, get: name => name === 'x-internal-run' ? token : null };
    const res = { locals: {}, status(code) { this.statusCode = code; return this; }, json(body) { this.body = body; return this; } };
    let authorized = false;
    await requireApiKey(req, res, () => { authorized = true; });
    return { req, res, authorized };
}
(async () => {
    for (const options of [{}, { token: 'é'.repeat(64) }, { token: internalRunHeader(), remote: '192.168.1.50' }, { token: internalRunHeader(), ip: '192.168.1.50' }, { token: internalRunHeader(), path: '/api/settings' }, { token: internalRunHeader(), path: '/tasks/fixture/api' }, { token: internalRunHeader(), method: 'GET' }]) {
        const result = await attempt(options);
        assert.equal(result.authorized, false);
        assert.equal(result.res.statusCode, 401);
    }
    for (const ip of ['127.0.0.1', '::1']) {
        const { req, res, authorized } = await attempt({ ip, remote: ip, token: internalRunHeader() });
        assert.equal(authorized, true);
        let ran = false;
        requireApiPermission('tasks:run', { taskParam: 'id' })(req, res, () => { ran = true; });
        assert.equal(ran, true);
        requireApiPermission('tasks:manage')(req, res, () => assert.fail('Internal token must not manage Tasks'));
        assert.equal(res.statusCode, 403);
        req.params.id = 'other';
        requireApiPermission('tasks:run', { taskParam: 'id' })(req, res, () => assert.fail('Internal capability must be scoped to requested task'));
        assert.equal(res.statusCode, 403);
    }
    console.log('Internal task capability: unauthenticated and spoofed requests blocked, scoped authenticated loopback works.');
})().catch(error => { console.error(error); process.exitCode = 1; });
