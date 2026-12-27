const assert = require('assert');
const { chromium } = require('playwright');
const bcrypt = require('bcryptjs');
const storage = require('../../../src/server/storage');

const frontendServerUrl = 'http://127.0.0.1:11345';
let serverStarted = false;

async function ensureServerRunning() {
    if (serverStarted) return;
    require('../../../server');
    for (let i = 0; i < 30; i++) {
        try {
            const res = await fetch(`${frontendServerUrl}/api/health`);
            if (res.status === 200) {
                serverStarted = true;
                return;
            }
        } catch {
            await new Promise(r => setTimeout(r, 200));
        }
    }
    throw new Error('Figranium server did not become ready for UI qualification');
}

async function authenticateThroughUi(page) {
    const originalUsers = JSON.parse(JSON.stringify(await storage.loadUsers()));
    const password = 'QualificationUiPassword123!';
    let email = 'qualification-ui@example.com';

    if (originalUsers.length) {
        const users = JSON.parse(JSON.stringify(originalUsers));
        email = users[0].email;
        users[0].password = await bcrypt.hash(password, 12);
        await storage.saveUsers(users);
    }

    try {
        const response = await page.goto(frontendServerUrl, { waitUntil: 'domcontentloaded' });
        assert.ok(response && response.status() < 400, `UI root returned ${response?.status()}`);
        await page.waitForSelector('input[name=auth-email]', { timeout: 10000 });

        const isSetup = await page.locator('input[name=auth-name]').count() > 0;
        if (isSetup) {
            await page.fill('input[name=auth-name]', 'Qualification UI User');
            await page.fill('input[name=auth-email]', email);
            await page.fill('input[name=auth-pass]', password);
            await page.fill('input[name=auth-pass-confirm]', password);
        } else {
            await page.fill('input[name=auth-email]', email);
            await page.fill('input[name=auth-pass]', password);
        }

        await page.click('button[type="submit"]');
        await page.waitForSelector('h1:has-text("Overview")', { timeout: 15000 });
        await page.waitForSelector('input[aria-label="Search Tasks"]', { timeout: 10000 });
        const themeIntroSkip = page.getByRole('button', { name: 'Skip', exact: true });
        if (await themeIntroSkip.isVisible().catch(() => false)) {
            await themeIntroSkip.click();
        }
        return originalUsers;
    } catch (error) {
        await storage.saveUsers(originalUsers);
        throw error;
    }
}

async function closeAndRestore(browser, originalUsers) {
    try {
        if (browser) await browser.close();
    } finally {
        if (originalUsers) await storage.saveUsers(originalUsers);
    }
}

const tests = [
    {
        id: 'UI-001',
        name: 'UI E2E - Authentication Flow & Dashboard Render',
        subsystem: 'ui-editor',
        setup: 'Real Chromium against the local Figranium server with restorable user storage',
        steps: 'Open Figranium, complete setup or login through the actual form, and wait for the Overview dashboard and Task search control.',
        expected: 'Authentication completes in the browser and the authenticated dashboard renders its core controls.',
        severity: 'CRITICAL',
        blocksV1: true,
        run: async () => {
            await ensureServerRunning();
            let browser;
            let originalUsers;
            try {
                browser = await chromium.launch({ headless: true });
                const page = await browser.newPage();
                originalUsers = await authenticateThroughUi(page);
                assert.strictEqual(await page.locator('h1:has-text("Overview")').count(), 1);
                assert.strictEqual(await page.locator('input[aria-label="Search Tasks"]').count(), 1);
                assert.ok(await page.getByRole('button', { name: 'Create Task', exact: true }).count() > 0);
            } finally {
                await closeAndRestore(browser, originalUsers);
            }
        }
    },
    {
        id: 'UI-002',
        name: 'UI E2E - Create Task, Autosave, Dashboard Search, and Cleanup',
        subsystem: 'ui-editor',
        setup: 'Authenticated Chromium session and restorable user storage',
        steps: 'Create a Task from the dashboard, name it in the editor, wait for autosave/ID assignment, return to Overview, search for the Task, then delete the test Task through the authenticated API.',
        expected: 'The Task is created by the UI, persisted by autosave, visible through dashboard search, and removable without leaving test data.',
        severity: 'CRITICAL',
        blocksV1: true,
        run: async () => {
            await ensureServerRunning();
            let browser;
            let originalUsers;
            let taskId = null;
            try {
                browser = await chromium.launch({ headless: true });
                const page = await browser.newPage();
                originalUsers = await authenticateThroughUi(page);

                await page.getByRole('button', { name: 'Create Task', exact: true }).click();
                const nameInput = page.locator('input[placeholder="Task name"]');
                await nameInput.waitFor({ state: 'visible', timeout: 10000 });
                await nameInput.fill('V1 Qualification UI Task');
                await nameInput.blur();

                for (let i = 0; i < 30 && !taskId; i++) {
                    const match = page.url().match(/\/tasks\/([a-zA-Z0-9_-]+)/);
                    if (match && match[1] !== 'new' && !match[1].startsWith('new_')) taskId = match[1];
                    if (!taskId) await page.waitForTimeout(250);
                }

                if (!taskId) {
                    const tasks = await page.evaluate(async () => {
                        const res = await fetch('/api/tasks');
                        if (!res.ok) throw new Error(`Task list failed with ${res.status}`);
                        return res.json();
                    });
                    taskId = tasks.find(t => t.name === 'V1 Qualification UI Task')?.id || null;
                }
                assert.ok(taskId, 'UI-created Task must be persisted with an ID');
                const configure = page.getByRole('button', { name: 'Configure On Execution triggers and start settings' });
                await configure.click();
                const dialog = page.getByRole('dialog', { name: 'On Execution' });
                await dialog.waitFor();
                const cookieState = dialog.getByRole('combobox', { name: 'Attached cookie state' });
                await cookieState.click();
                assert.equal(await cookieState.getAttribute('aria-expanded'), 'true');
                await cookieState.press('Escape');
                assert.equal(await cookieState.getAttribute('aria-expanded'), 'false');
                assert.ok(await dialog.isVisible(), 'Escaping a nested select must not close its dialog');
                await dialog.getByRole('button', { name: 'Close', exact: true }).click();
                await dialog.waitFor({ state: 'hidden' });
                const settings = page.getByRole('button', { name: 'Open Task Settings' });
                await settings.press('Enter');
                const taskSettings = page.getByRole('dialog', { name: 'Task Settings' });
                await taskSettings.waitFor();
                for (let tab = 0; tab < 24; tab += 1) {
                    await page.keyboard.press('Tab');
                    assert.equal(await taskSettings.evaluate(el => el.contains(document.activeElement)), true,
                        'Task Settings must contain keyboard focus');
                }
                await taskSettings.getByRole('button', { name: 'Close settings' }).click();
                await taskSettings.waitFor({ state: 'hidden' });
                // Sticky notes must be operable without right-click, double-click, or dragging.
                await page.getByRole('button', { name: 'Add sticky note' }).press('Enter');
                const noteContent = page.getByRole('textbox', { name: 'Sticky note content' });
                await noteContent.fill('Qualification keyboard note');
                await noteContent.press('Control+Enter');
                await page.getByText('Qualification keyboard note', {exact:true}).waitFor();
                await page.getByRole('button', {name:'Sticky note options'}).press('Enter');
                const noteOptions = page.getByRole('dialog', {name:'Sticky note options'});
                await noteOptions.getByLabel('Horizontal position').fill('320');
                await noteOptions.getByLabel('Vertical position').fill('180');
                await noteOptions.getByLabel('Width').fill('260');
                await noteOptions.getByRole('button', {name:'Apply position and width'}).click();
                await noteOptions.waitFor({state:'hidden'});
                await page.waitForFunction(() => {
                    const note = document.querySelector('[data-sticky-note-id]');
                    return note?.style.left === '320px' && note?.style.top === '180px' && note?.style.width === '260px';
                });
                await page.getByRole('button', {name:'Sticky note options'}).press('Enter');
                await noteOptions.getByRole('button', {name:'Delete note'}).click();
                await page.locator('[data-sticky-note-id]').waitFor({state:'detached'});
                await page.setViewportSize({ width: 390, height: 844 });
                const toolGroup = page.getByRole('group', { name: 'Task tools' });
                assert.equal(await toolGroup.getByRole('button').count(), 6);
                assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true, 'Mobile editor must not overflow the viewport');
                await page.waitForFunction(() => { const card = document.querySelector('.canvas-execution-card')?.getBoundingClientRect(); const canvas = document.querySelector('.canvas-workflow')?.getBoundingClientRect(); return card && canvas && card.left >= canvas.left - 1 && card.right <= canvas.right + 1; });
                await page.waitForFunction(() => {
                    const bar = document.querySelector('.editor-top-bar')?.getBoundingClientRect();
                    const card = document.querySelector('.canvas-execution-card')?.getBoundingClientRect();
                    const name = document.querySelector('input[aria-label="Task name"]')?.getBoundingClientRect();
                    const runBar = document.querySelector('.editor-action-bar')?.getBoundingClientRect();
                    const canvas = document.querySelector('.canvas-workflow')?.getBoundingClientRect();
                    return bar && card && name && runBar && canvas && name.left >= bar.left && name.right <= bar.right && card.top >= bar.bottom - 1 && runBar.left >= canvas.left && runBar.right <= canvas.right;
                });
                await page.setViewportSize({ width: 1280, height: 720 });

                await page.click('[data-testid="sidebar-dashboard"]');
                const search = page.locator('input[aria-label="Search Tasks"]');
                await search.waitFor({ state: 'visible', timeout: 10000 });
                await search.fill('V1 Qualification UI Task');
                await page.waitForTimeout(150);
                assert.ok(await page.getByText('V1 Qualification UI Task', { exact: true }).count() > 0, 'Created Task must appear in dashboard search results');

                const deleteStatus = await page.evaluate(async (id) => {
                    const res = await fetch(`/api/tasks/${id}`, { method: 'DELETE', headers: { 'X-Requested-With': 'XMLHttpRequest' } });
                    return res.status;
                }, taskId);
                assert.ok([200, 204].includes(deleteStatus), `Cleanup delete returned ${deleteStatus}`);
                taskId = null;
            } finally {
                if (browser && taskId) {
                    try {
                        const pages = browser.contexts()[0]?.pages() || [];
                        if (pages[0]) await pages[0].evaluate(async (id) => fetch(`/api/tasks/${id}`, { method: 'DELETE', headers: { 'X-Requested-With': 'XMLHttpRequest' } }), taskId);
                    } catch { /* best effort cleanup before state restore */ }
                }
                await closeAndRestore(browser, originalUsers);
            }
        }
    }
];

module.exports = { tests };
