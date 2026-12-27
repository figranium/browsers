const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');

(async () => {
    const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'figranium-cookie-stress-'));
    const file = path.join(directory, 'states.json');
    const constants = require('../src/server/constants');
    constants.COOKIE_STATES_FILE = file;
    const legacy = require('../browser-storage-state');
    legacy.loadSharedBrowserState = async () => ({
        cookies: [{name:'legacy-fixture',value:'fixture',expires:-1}], origins: []
    });
    const states = require('../src/server/cookie-states');
    try {
        const created = await Promise.all(Array.from({length:64}, (_, i) => Promise.all([
            states.createCookieState('Stress ' + i), states.listCookieStates()
        ]).then(([state]) => state)));
        assert.equal((await states.listCookieStates()).length, 65);
        assert.equal(new Set(created.map(state => state.id)).size, 64);
        assert.equal((await states.getCookieState('cookies_default')).state.cookies[0].name, 'legacy-fixture');
        await Promise.all(created.map((state, i) => states.updateCookieState(state.id, {cookies:[{ name:'c'+i, value:'v', expires:-1 }], origins:[]})));
        for (const [i, state] of created.entries()) assert.equal((await states.getCookieState(state.id)).state.cookies[0].name, 'c'+i);
        await Promise.all(created.map(state => states.deleteCookieState(state.id)));
        assert.equal((await states.listCookieStates()).length, 1);
        await states.clearCookieStates();
        assert.deepEqual((await states.getCookieState('cookies_default')).state.cookies, []);
        await states.replaceCookieStates([{id:'cookies_default',name:'Default',state:{cookies:[],origins:[]}}]);
        assert.deepEqual((await states.getCookieState('cookies_default')).state.cookies, []);
        const corrupt = '{broken original bytes';
        await fs.writeFile(file, corrupt);
        await assert.rejects(states.createCookieState('must not overwrite'));
        assert.equal(await fs.readFile(file, 'utf8'), corrupt);
        assert.deepEqual(await fs.readdir(directory), ['states.json']);
        console.log('64 concurrent creates/reads, 64 updates, 64 deletes, migration, reset, restore and corrupt-file preservation passed.');
    } finally {
        await fs.rm(directory, { recursive:true, force:true });
    }
})().catch(error => { console.error(error); process.exitCode = 1; });
