const express = require('express');
const { requireAuth, csrfProtection, dataRateLimiter } = require('../middleware');
const states = require('../cookie-states');
const router = express.Router();
const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const validState = value => record(value) && Array.isArray(value.cookies)
    && value.cookies.every(record) && (value.origins === undefined || Array.isArray(value.origins) && value.origins.every(record));
const invalidState = res => res.status(400).json({ error: 'COOKIE_STATE_REQUIRED' });

router.get('/', requireAuth, async (_req, res) => res.json({ states: await states.listCookieStates() }));
router.get('/:id', requireAuth, async (req, res) => { const item = await states.getCookieState(req.params.id); if (!item) return res.status(404).json({ error: 'COOKIE_STATE_NOT_FOUND' }); res.json({ ...states.publicState(item), state: item.state }); });
router.post('/', csrfProtection, dataRateLimiter, requireAuth, async (req, res) => {
    const source = req.body?.state === undefined ? { cookies: [], origins: [] } : req.body.state;
    if (!validState(source)) return invalidState(res);
    const item = await states.createCookieState(req.body?.name, source); res.status(201).json(states.publicState(item));
});
router.patch('/:id', csrfProtection, dataRateLimiter, requireAuth, async (req, res) => {
    if (req.body?.state !== undefined && !validState(req.body.state)) return invalidState(res);
    const item = req.body?.state !== undefined ? await states.updateCookieState(req.params.id, req.body.state) : await states.renameCookieState(req.params.id, req.body?.name);
    if (!item) return res.status(404).json({ error: 'COOKIE_STATE_NOT_FOUND' }); res.json(states.publicState(item));
});
router.delete('/:id', csrfProtection, dataRateLimiter, requireAuth, async (req, res) => { if (!await states.deleteCookieState(req.params.id)) return res.status(404).json({ error: 'COOKIE_STATE_NOT_FOUND' }); res.json({ ok: true }); });
module.exports = router;
