const { chromium } = require('../../stealth-chromium');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { DATA_DIR, STORAGE_STATE_PATH } = require('./constants');

const PROFILE_DIRS = ['browser-profile', 'browser-profile-scrape', 'browser-profile-headful'].map(name => path.join(DATA_DIR, name));
const ARCHIVE_DIR = path.join(DATA_DIR, 'legacy-storage');

async function migrateStorageState({ statePath = STORAGE_STATE_PATH, profileDirs = PROFILE_DIRS, archiveDir = ARCHIVE_DIR, browser = chromium } = {}) {
    if (!fs.existsSync(statePath)) return;
    let raw, state;
    try {
        raw = fs.readFileSync(statePath);
        state = JSON.parse(raw.toString('utf8'));
    } catch {
        console.warn('[MIGRATION] Unreadable legacy storage state; keeping the original for recovery.');
        return;
    }
    const cookies = Array.isArray(state?.cookies) ? state.cookies : [];
    const now = Date.now() / 1000;
    const validCookies = cookies.filter(c => c && (!c.expires || c.expires === -1 || c.expires > now));
    if (!validCookies.length) return; // The file can still contain recoverable origin storage.

    const digest = crypto.createHash('sha256').update(raw).digest('hex');
    let migrated = 0;
    for (const profileDir of profileDirs) {
        let context;
        try {
            await fs.promises.mkdir(profileDir, { recursive: true });
            context = await browser.launchPersistentContext(profileDir, {
                headless: true,
                args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage']
            });
            await context.addCookies(validCookies);
            await context.close();
            context = undefined;
            migrated++;
            console.log(`[MIGRATION] Injected cookies into ${path.basename(profileDir)}`);
        } catch (error) {
            console.error(`[MIGRATION] Failed for ${path.basename(profileDir)}: ${error.message}`);
        } finally {
            if (context) await context.close().catch(() => {});
        }
    }
    if (migrated !== profileDirs.length) {
        console.warn('[MIGRATION] Not all profiles migrated; keeping original for retry.');
        return;
    }
    try {
        await fs.promises.mkdir(archiveDir, { recursive: true, mode: 0o700 });
        const backup = path.join(archiveDir, `${digest}.json`);
        try { await fs.promises.writeFile(backup, raw, { flag: 'wx', mode: 0o600 }); }
        catch (error) { if (error.code !== 'EEXIST') throw error; }
        const saved = await fs.promises.readFile(backup);
        const current = await fs.promises.readFile(statePath);
        if (!saved.equals(raw) || !current.equals(raw)) throw new Error('Legacy state changed or backup did not match');
        await fs.promises.unlink(statePath);
        console.log('[MIGRATION] Archived original state after all profiles migrated.');
    } catch (error) {
        console.error(`[MIGRATION] Original state retained: ${error.message}`);
    }
}
module.exports = { migrateStorageState };
