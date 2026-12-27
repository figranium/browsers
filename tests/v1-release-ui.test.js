'use strict';

const assert = require('node:assert/strict');
const { chromium } = require('playwright');

// Serve a production build with npm run preview. This checks the real UI with
// fixture responses; it does not sign in, launch a Task, or touch saved data.
async function run() {
    const browser = await chromium.launch({
        headless: true,
        executablePath: process.env.FIGRANIUM_TEST_CHROMIUM || undefined,
        args: ['--no-sandbox'],
    });
    try {
        const page = await browser.newPage({ viewport: { width: 1365, height: 900 } });
        const saveRequests = [];
        const pageErrors = [];
        page.on('pageerror',error=>pageErrors.push(error.message));
        let fixture = { id: 'fixture-task', name: 'Fixture Task', mode: 'agent', url: 'https://example.test/',
            actions: [], variables: {}, last_opened: 1, wait: 0 };
        await page.route('**/api/**', async route => {
            const path = new URL(route.request().url()).pathname;
            if (path === '/api/auth/me') {
                return route.fulfill({ json: { authenticated: true, user: {
                    id: 'fixture', name: 'Release Test', email: 'fixture@example.test',
                } } });
            }
            if (path === '/api/tasks') {
                if (run.failTasks && route.request().method() === 'GET') {
                    return route.fulfill({ status: 503, json: { error: 'TEST_UNAVAILABLE' } });
                }
                if (route.request().method() === 'POST') {
                    const task = route.request().postDataJSON();
                    saveRequests.push({name:task.name,id:task.id,query:new URL(route.request().url()).search});
                    if (task.name === 'Rejected edit') return route.fulfill({status:503,json:{error:'TEST_SAVE_UNAVAILABLE'}});
                    if (task.name === 'First delayed creation') await new Promise(resolve => setTimeout(resolve, 650));
                    fixture = { ...task, id: 'fixture-task' };
                    return route.fulfill({ json: fixture });
                }
                return route.fulfill({ json: [fixture] });
            }
            if (path === '/api/tasks/fixture-task') return route.fulfill({ json: fixture });
            if (path.endsWith('/cookie-states')) return route.fulfill({ json: [] });
            if (path === '/api/executions') return route.fulfill({ json: { executions: [] } });
            return route.fulfill({ json: {} });
        });
        run.failTasks = true;
        await page.goto(process.env.FIGRANIUM_UI_TEST_URL || 'http://127.0.0.1:4189/');
        await page.getByRole('heading', { name: 'Unable to load Tasks' }).waitFor();
        // Focus the explicit retry before restoring the fixture. Background refreshes
        // may otherwise replace the error UI just as Playwright tries to click.
        await page.getByRole('button', { name: 'Try again' }).focus();
        run.failTasks = false;
        await page.keyboard.press('Enter');
        await page.getByRole('heading', { name: 'Overview' }).waitFor();
        await page.keyboard.press('/');
        assert.equal(await page.evaluate(() => document.activeElement.getAttribute('aria-label')), 'Search Tasks');
        await page.getByRole('textbox', { name: 'Search Tasks' }).fill('not present');
        await page.getByText('No matching Tasks').waitFor();
        await page.getByRole('button', { name: 'Clear search', exact: true }).last().click();

        const toggle = page.getByRole('button', { name: 'More Create Task options' });
        await toggle.focus();
        await page.keyboard.press('ArrowUp');
        const focused = () => page.evaluate(() => document.activeElement.textContent.trim());
        await page.waitForFunction(() => document.activeElement.textContent.includes('Create from a template'));
        assert.match(await focused(), /Create from a template/);
        await page.keyboard.press('ArrowDown');
        assert.match(await focused(), /Start from scratch/);
        await page.keyboard.press('Escape');
        assert.equal(await toggle.getAttribute('aria-expanded'), 'false');
        assert.equal(await toggle.evaluate(el => el === document.activeElement), true);

        await page.getByRole('button', { name: 'Create Task', exact: true }).click();
        const taskName = page.getByRole('textbox', { name: 'Task name' });
        const createdRequest = page.waitForRequest(request => request.method() === 'POST'
            && new URL(request.url()).pathname === '/api/tasks' && request.postDataJSON()?.name === 'First delayed creation');
        await taskName.fill('First delayed creation');
        await taskName.blur();
        await createdRequest;
        await taskName.fill('Release qualification task');
        await taskName.blur();
        await page.waitForURL('**/tasks/fixture-task');
        assert.equal(fixture.name, 'Release qualification task');
        assert.equal(saveRequests.filter(request => request.query.includes('create=true')).length,1);
        assert.equal(saveRequests.find(request => request.name === 'Release qualification task').id,'fixture-task');

        // A failed autosave must preserve the current draft, notify the
        // operator, and not poison the queued next valid save.
        const failedSave = page.waitForResponse(response => response.request().method()==='POST'
            && new URL(response.url()).pathname==='/api/tasks' && response.status()===503);
        await taskName.fill('Rejected edit');
        await taskName.blur();
        await failedSave;
        await page.getByText('Could not save Task. Your changes remain in the editor; try again.',{exact:true}).waitFor();
        assert.equal(await taskName.inputValue(),'Rejected edit');
        const recoveredSave = page.waitForResponse(response=>response.request().method()==='POST'
            && new URL(response.url()).pathname==='/api/tasks' && response.request().postDataJSON()?.name==='Recovered edit' && response.ok());
        await taskName.fill('Recovered edit');
        await taskName.blur();
        await recoveredSave;
        assert.equal(fixture.name,'Recovered edit');
        const settings = page.getByRole('button', { name: 'Open Task Settings' });
        const configure = page.getByRole('button', { name: 'Configure On Execution triggers and start settings' });
        await configure.waitFor();
        assert.equal(await configure.locator('button').count(), 0);
        await configure.press('Enter');
        const config = page.getByRole('dialog', { name: 'On Execution' });
        await config.waitFor();
        if (process.env.FIGRANIUM_UI_SCREENSHOT) await page.screenshot({ path: process.env.FIGRANIUM_UI_SCREENSHOT });
        await config.getByRole('button', { name: 'Close', exact: true }).click();
        await settings.press('Space');
        await page.getByRole('dialog', { name: 'Task Settings' }).waitFor();
        assert.equal(await config.count(), 0, 'Task Settings must not also open the execution dialog');
        const taskSettings = page.getByRole('dialog', { name: 'Task Settings' });
        for (let i = 0; i < 24; i++) {
            await page.keyboard.press('Tab');
            assert.equal(await taskSettings.evaluate(el => el.contains(document.activeElement)), true,
                'Keyboard focus must remain inside Task Settings');
        }
        await taskSettings.getByRole('button', { name: 'Close settings' }).click();
        await taskSettings.waitFor({ state: 'hidden' });
        await page.getByRole('button', { name: /Add action/i }).first().press('Enter');
        const palette = page.getByRole('dialog', { name: 'Add block' });
        const searchActions = palette.getByRole('combobox', { name: 'Search actions' });
        await searchActions.fill('wait');
        await searchActions.press('ArrowDown');
        await searchActions.press('Enter');
        const waitConfig = page.getByRole('dialog', { name: 'Wait' });
        await waitConfig.waitFor();
        await waitConfig.getByRole('button', { name: 'Close', exact: true }).click();
        const blockConfig = page.getByRole('button', { name: /Configure block 1: Wait/ });
        await blockConfig.press('Enter');
        await waitConfig.waitFor();
        await waitConfig.getByRole('button', { name: 'Close', exact: true }).click();
        await page.getByRole('button', { name: 'Add sticky note' }).press('Enter');
        const noteContent = page.getByRole('textbox', { name: 'Sticky note content' });
        await noteContent.fill('Keyboard-accessible note');
        await noteContent.press('Control+Enter');
        await page.getByText('Keyboard-accessible note').waitFor();
        await page.getByRole('button', { name: 'Sticky note options' }).press('Enter');
        const noteOptions = page.getByRole('dialog', { name: 'Sticky note options' });
        await noteOptions.getByLabel('Horizontal position').fill('320');
        await noteOptions.getByLabel('Vertical position').fill('180');
        await noteOptions.getByLabel('Width').fill('260');
        await noteOptions.getByRole('button', { name: 'Apply position and width' }).click();
        await noteOptions.waitFor({state:'hidden'});
        await page.waitForFunction(() => {
            const note = document.querySelector('[data-sticky-note-id]');
            return note?.style.left === '320px' && note?.style.top === '180px' && note?.style.width === '260px';
        });
        await page.getByRole('button', { name: 'Sticky note options' }).press('Enter');
        await noteOptions.getByRole('button', { name: 'Delete note' }).click();
        await page.locator('[data-sticky-note-id]').waitFor({state:'detached'});
        for (const width of [320, 390]) {
            await page.setViewportSize({ width, height: 844 });
            await page.waitForFunction(() => {
                const bar = document.querySelector('.editor-top-bar')?.getBoundingClientRect();
                const card = document.querySelector('.canvas-execution-card')?.getBoundingClientRect();
                const name = document.querySelector('input[aria-label="Task name"]')?.getBoundingClientRect();
                const runBar = document.querySelector('.editor-action-bar')?.getBoundingClientRect();
                const canvas = document.querySelector('.canvas-workflow')?.getBoundingClientRect();
                return bar && card && name && runBar && canvas && name.left >= bar.left && name.right <= bar.right && card.top >= bar.bottom - 1 && runBar.left >= canvas.left && runBar.right <= canvas.right;
            });
            assert.equal(await page.getByRole('group', { name: 'Task tools' }).getByRole('button').count(), 6);
        }

        assert.deepEqual(pageErrors, [], 'Editor must not produce uncaught page errors');
    } finally {
        await browser.close();
    }
}

run().then(
    () => console.log('Release UI checks passed in Chromium.'),
    error => { console.error(error); process.exitCode = 1; }
);
