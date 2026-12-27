const crypto = require('crypto');
const rateLimit = require('express-rate-limit');
const { REQUEST_LIMIT_WINDOW_MS, AUTH_RATE_LIMIT_MAX, DATA_RATE_LIMIT_MAX } = require('./constants');
const { loadAllowedIps, verifyApiKey } = require('./storage');
const { normalizeIp } = require('./utils');
const { recordActivity } = require('./telemetry');
const { isTrustedInternalRun } = require('./internal-run');

const authRateLimiter = rateLimit({
    windowMs: REQUEST_LIMIT_WINDOW_MS,
    max: AUTH_RATE_LIMIT_MAX,
    standardHeaders: true,
    legacyHeaders: false,
    validate: { xForwardedForHeader: false, trustProxy: false }
});

const dataRateLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: DATA_RATE_LIMIT_MAX,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'TOO_MANY_REQUESTS' },
    validate: { xForwardedForHeader: false, trustProxy: false }
});

// Public SPA navigation keeps its own budget. A burst of browser reloads
// must not exhaust the stricter authenticated data-operation quota (or vice
// versa). Both limits still use the configured per-minute maximum.
const navigationRateLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: DATA_RATE_LIMIT_MAX,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'TOO_MANY_REQUESTS' },
    validate: { xForwardedForHeader: false, trustProxy: false }
});

// Cap requests before body parsing/session I/O, including otherwise cheap
// health/read endpoints. Existing stricter per-operation limits still apply.
const apiBoundaryLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: Math.max(1, Number(process.env.API_RATE_LIMIT_MAX) || 1800),
    standardHeaders: false,
    legacyHeaders: false,
    message: { error: 'TOO_MANY_REQUESTS' },
    validate: { xForwardedForHeader: false, trustProxy: false }
});

const csrfProtection = (req, res, next) => {
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
        return next();
    }
    const origin = req.get('Origin');
    const referer = req.get('Referer');
    const host = req.get('Host');

    let originHost = null;
    if (origin) {
        try {
            originHost = new URL(origin).host;
        } catch {
            return res.status(403).json({ error: 'CSRF_INVALID_ORIGIN' });
        }
    }

    let refererHost = null;
    if (referer) {
        try {
            refererHost = new URL(referer).host;
        } catch {
            return res.status(403).json({ error: 'CSRF_INVALID_REFERER' });
        }
    }

    if (originHost && originHost !== host) {
        return res.status(403).json({ error: 'CSRF_ORIGIN_MISMATCH' });
    }
    if (refererHost && refererHost !== host) {
        return res.status(403).json({ error: 'CSRF_REFERER_MISMATCH' });
    }

    if (!origin && !referer) {
        const isApi = req.xhr || req.get('x-api-key') || req.get('authorization') || isTrustedInternalRun(req, isLoopback);
        if (!isApi) {
            return res.status(403).json({ error: 'CSRF_MISSING_ORIGIN' });
        }
    }

    next();
};

const isIpAllowed = async (ip) => {
    const allowlist = await loadAllowedIps();
    if (!allowlist || allowlist.size === 0) return true;
    return allowlist.has(normalizeIp(ip));
};

// Express trims the mounted router prefix from req.path. Classify by
// originalUrl/baseUrl as well, so unauthenticated API clients never receive
// a login-page redirect that fetch may follow into an HTTP 200 HTML shell.
const isApiRequest = req => req.xhr || [req.originalUrl, req.baseUrl, req.path].some(value => {
    if (typeof value !== 'string') return false;
    const pathname = value.split('?')[0];
    return pathname === '/api' || pathname.startsWith('/api/');
});

const requireIpAllowlist = async (req, res, next) => {
    const ip = req.ip || req.connection?.remoteAddress || req.socket?.remoteAddress;
    if (await isIpAllowed(ip)) return next();
    if (isApiRequest(req)) {
        return res.status(403).json({ error: 'IP_NOT_ALLOWED' });
    }
    return res.status(403).send('Forbidden');
};

const requireAuth = (req, res, next) => {
    if (req.session?.user) {
        res.locals.figraniumActivity = 'ui';
        next();
    } else {
        if (isApiRequest(req)) {
            res.status(401).json({ error: 'UNAUTHORIZED' });
        } else {
            res.redirect('/login');
        }
    }
};

const requireAuthForSettings = (req, res, next) => {
    // Always require authentication for settings, even in development.
    return requireAuth(req, res, next);
};

const requireAuthOrApiKey = async (req, res, next) => {
    if (req.session?.user) {
        return next();
    }
    return requireApiKey(req, res, next);
};

const isLoopback = (ip) => {
    const normalized = normalizeIp(ip);
    return normalized === '127.0.0.1' || normalized === '::1';
};

const requireApiKey = async (req, res, next) => {
    // Only an authenticated, process-local capability can start a child task.
    // A bare header or a reverse proxy's loopback connection grants nothing.
    if (isTrustedInternalRun(req, isLoopback)) {
        req.apiKey = { id: 'internal-run', permissions: ['tasks:run'], taskIds: [String(req.params.id)] };
        return next();
    }
    const headerKey = req.get('x-api-key');
    const authHeader = req.get('authorization');
    const bearerKey = typeof authHeader === 'string' ? authHeader.match(/^Bearer[ 	]+(\S+)$/i)?.[1] : null;
    const providedKey = headerKey || bearerKey;

    if (!providedKey || typeof providedKey !== 'string') {
        return res.status(401).json({ error: 'INVALID_API_KEY' });
    }
    const key = await verifyApiKey(providedKey).catch(() => null);
    if (!key) {
        return res.status(401).json({ error: 'INVALID_API_KEY' });
    }
    req.apiKey = key;
    res.locals.figraniumActivity = 'api';
    next();
};

const requireApiPermission = (permission, { taskParam = null, taskBody = null } = {}) => (req, res, next) => {
    if (!req.apiKey) return res.status(401).json({ error: 'INVALID_API_KEY' });
    const grants = req.apiKey.permissions || [];
    const allowed = grants.includes(permission) ||
        (['tasks:read', 'tasks:run', 'results:read'].includes(permission) && grants.includes('tasks:manage')) ||
        (permission === 'tasks:read' && (grants.includes('tasks:run') || grants.includes('results:read'))) ||
        (permission === 'results:read' && grants.includes('tasks:run')) ||
        (permission === 'tasks:run' && grants.includes('results:read'));
    if (!allowed) return res.status(403).json({ error: 'API_KEY_FORBIDDEN' });
    // A Task allowlist cannot authorize global resources without a Task ID to check.
    if (permission === 'tasks:manage' && !taskParam && !taskBody && req.apiKey.taskIds?.length) {
        return res.status(403).json({ error: 'TASK_NOT_ALLOWED' });
    }
    const taskId = taskParam ? String(req.params[taskParam] || '') : taskBody ? String(req.body?.[taskBody] || '') : '';
    // Scoped keys cannot create unlisted tasks or overwrite another task through a body ID.
    if (taskBody && req.apiKey.taskIds?.length && !taskId) return res.status(403).json({ error: 'TASK_NOT_ALLOWED' });
    if (taskId && req.apiKey.taskIds?.length && !req.apiKey.taskIds.includes(taskId)) return res.status(403).json({ error: 'TASK_NOT_ALLOWED' });
    next();
};

const requireScopedPermission = (permission, options = {}) => (req, res, next) => {
    if (!req.apiKey) return next();
    return requireApiPermission(permission, options)(req, res, next);
};

module.exports = {
    authRateLimiter,
    dataRateLimiter,
    navigationRateLimiter,
    apiBoundaryLimiter,
    csrfProtection,
    requireIpAllowlist,
    requireAuth,
    requireAuthForSettings,
    requireApiKey,
    requireApiPermission,
    requireScopedPermission,
    requireAuthOrApiKey,
    isIpAllowed
};
