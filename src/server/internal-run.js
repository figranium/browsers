'use strict';
const { randomBytes, timingSafeEqual } = require('node:crypto');
// Process-local capability: never persisted, supplied by users, or sent to a page.
const token = randomBytes(32).toString('hex');
const internalRunHeader = () => token;
function isTrustedInternalRun(req, isLoopback) {
    if (req.method !== 'POST' || !/^\/(?:api\/)?tasks\/[a-zA-Z0-9_-]+\/api$/.test(req.path || '')) return false;
    if (!isLoopback(req.ip) || !isLoopback(req.socket?.remoteAddress)) return false;
    const supplied = req.get('x-internal-run');
    if (typeof supplied !== 'string' || !/^[0-9a-f]{64}$/.test(supplied)) return false;
    return timingSafeEqual(Buffer.from(supplied), Buffer.from(token));
}
module.exports = { internalRunHeader, isTrustedInternalRun };
