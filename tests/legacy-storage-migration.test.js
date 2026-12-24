const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const { migrateStorageState } = require('../src/server/migrate-storage');

test('legacy browser state survives malformed files and partial migration; complete migration archives original bytes', async () => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), 'figranium-migration-'));
    const statePath = path.join(root, 'storage_state.json');
    const profileDirs = ['agent', 'scrape', 'headful'].map(name => path.join(root, name));
    const archiveDir = path.join(root, 'archive');
    let fail = true;
    let closed = 0;
    const browser = { async launchPersistentContext(dir) {
        return { async addCookies(cookies) { assert.equal(cookies.length, 1); if (fail && dir === profileDirs[1]) throw new Error('fixture failure'); }, async close() { closed++; } };
    }};
    const options = { statePath, profileDirs, archiveDir, browser };
    try {
        await fs.writeFile(statePath, 'invalid json');
        await migrateStorageState(options);
        assert.equal(await fs.readFile(statePath, 'utf8'), 'invalid json');
        const raw = JSON.stringify({ cookies: [{ name: 'fixture', value: 'value', expires: -1 }], origins: [{ origin: 'https://example.test', localStorage: [] }] });
        await fs.writeFile(statePath, raw);
        await migrateStorageState(options);
        assert.equal(await fs.readFile(statePath, 'utf8'), raw);
        assert.equal(closed, 3);
        fail = false;
        await migrateStorageState(options);
        await assert.rejects(fs.readFile(statePath), { code: 'ENOENT' });
        const archives = await fs.readdir(archiveDir);
        assert.equal(archives.length, 1);
        const archivePath = path.join(archiveDir, archives[0]);
        assert.equal(await fs.readFile(archivePath, 'utf8'), raw);
        assert.equal((await fs.stat(archivePath)).mode & 0o777, 0o600);
    } finally { await fs.rm(root, { recursive: true, force: true }); }
});
