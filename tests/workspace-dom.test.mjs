// Run after npm run build. Exercise the bundled app against in-memory workspace fixtures.
import { JSDOM } from 'jsdom';
import { readFileSync, readdirSync } from 'node:fs';
import assert from 'node:assert/strict';
import { setTimeout as sleep } from 'node:timers/promises';

const { window } = new JSDOM('<div id="root"></div>', { url: 'https://workspace.test/', pretendToBeVisual: true });
for (const key of ['window', 'document', 'location', 'history', 'localStorage', 'sessionStorage', 'navigator', 'HTMLElement', 'Element', 'Node', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement', 'SVGElement', 'MutationObserver', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'CustomEvent', 'Event', 'MouseEvent', 'KeyboardEvent']) {
    Object.defineProperty(globalThis, key, { value: window[key], configurable: true });
}
globalThis.matchMedia = window.matchMedia = () => ({matches: false, addEventListener() {}, removeEventListener() {}});
globalThis.ResizeObserver = window.ResizeObserver = class { observe() {} disconnect() {} unobserve() {} };
globalThis.IntersectionObserver = window.IntersectionObserver = ResizeObserver;
globalThis.EventSource = window.EventSource = class { close() {} addEventListener() {} };
window.HTMLDialogElement.prototype.showModal ??= function () { this.open = true; };
window.HTMLDialogElement.prototype.close ??= function () { this.open = false; };
window.Element.prototype.scrollIntoView = () => {};
// JSDOM does not lay out elements. Supply realistic control dimensions to
// exercise the actual SoftBody runtime instead of its no-size fallback.
Object.defineProperty(window.HTMLElement.prototype, 'offsetWidth', { configurable: true, get() {
    return this.matches?.('.sidebar-nav-action') ? 48 : this.matches?.('.tactile-button, .bg-action') ? 120 : 0;
}});
Object.defineProperty(window.HTMLElement.prototype, 'offsetHeight', { configurable: true, get() {
    return this.matches?.('.tactile-button, .bg-action') ? 48 : 0;
}});
window.Element.prototype.animate = () => ({cancel() {}, finished: Promise.resolve()});
window.HTMLCanvasElement.prototype.getContext = () => new Proxy({}, { get: () => () => {} });
const fixtures = {
    '/api/auth/me': {authenticated: true, user: {id:'demo', name:'Demo'}},
    '/api/settings/theme': {theme: 'solarized-dark'},
    '/api/tasks': ['agent','scrape'].map((mode,i) => ({ id: 't'+i, name: 'Example '+mode, url: 'https://example.test/', actions: [], variables: {}, mode, schedule: {enabled: !!i} })),
    '/api/executions': {executions: [{id:'r1', taskName:'Demo run', timestamp:1000, status:200, mode:'agent', source:'editor'}]},
    '/api/templates': {items: [], total: 0},
    '/api/cookie-states': [],
    '/api/cabinets': {cabinets: [{id: 'inbox', name: 'Inbox', itemCount: 0, unuploadedCount: 0}], defaultCabinetId: 'inbox'},
    '/api/executions/r1': {execution: {id: 'r1', taskName: 'Demo run', timestamp: 1000, mode: 'agent', source: 'editor', status: 200}},
};
let authSubmission = null;
let savedTask = null;
const authCase = process.env.AUTH_CASE;
const signedIn = fixtures['/api/auth/me'];
if (authCase) {
    fixtures['/api/auth/me'] = { authenticated: false };
    fixtures['/api/auth/check-setup'] = { setupRequired: authCase === 'setup' };
}
globalThis.fetch = window.fetch = async (url, init) => {
    const path = new URL(url, location.href).pathname;
    if (authCase && ['/api/auth/setup', '/api/auth/login'].includes(path)) {
        authSubmission = { path, payload: JSON.parse(init.body) };
        fixtures['/api/auth/me'] = signedIn;
        return Response.json({});
    }
    if (path === '/api/settings/theme' && init?.method === 'POST') {
        fixtures[path] = JSON.parse(init.body);
        return Response.json(fixtures[path]);
    }
    if (path === '/api/tasks' && init?.method === 'POST') {
        const body = JSON.parse(init.body);
        assert.equal(body.name, 'Saved workspace task');
        assert.ok(Array.isArray(body.actions), 'Save must send a Task, not an input event');
        savedTask = { ...body, id: 'saved-task' };
        fixtures[path] = [savedTask, ...fixtures[path].filter(task => task.id !== savedTask.id)];
        fixtures[path + '/saved-task'] = savedTask;
        return Response.json(savedTask);
    }
    return Response.json(fixtures[path] ?? {});
};
const wait = async (check, description) => {
    for (let i = 0; i < 100; i++) {
        const result = check();
        if (result) return result;
        await sleep(25);
    }
    throw Error(description + ' — ' + document.body.textContent.slice(0, 400));
};
async function click(text) {
    const el = await wait(() => [...document.querySelectorAll('button')].find(b => (b.querySelector(".bg-content") ?? b).textContent.trim() === text || b.getAttribute('aria-label') === text), text);
    el.click();
    await sleep(75);
}
const find = selector => wait(() => document.querySelector(selector), selector);
try {
    if (process.env.EMPTY_WORKSPACE) fixtures['/api/tasks'] = [];
    assert.ok(readdirSync('dist/assets').some(name => /^BubblgumSans-Variable-.*\.woff2$/.test(name)));
    assert.match(readFileSync('dist/figranium_logo.svg', 'utf8'), /Vector contours of the checked-in Browsers banner/);
    const entry = readFileSync('dist/index.html','utf8').match(/src="(\/assets\/index-[^"]+\.js)"/)[1];
    await import('../dist' + entry);
    if (authCase) {
        const setField = async (name, value) => {
            const field = await find('input[name="' + name + '"]');
            Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(field, value);
            field.dispatchEvent(new Event('input', { bubbles: true }));
            await sleep(25);
        };
        await find('img[src="/figranium_logo.svg"]');
        await find('input[name="auth-email"]');
        assert.equal(!!document.querySelector('input[name="auth-name"]'), authCase === 'setup');
        if (authCase === 'setup') await setField('auth-name', 'Workspace test');
        await setField('auth-email', 'test@example.test');
        const password = await find('input[name="auth-pass"]');
        assert.equal(password.type, 'password');
        await click('Show password');
        assert.equal(password.type, 'text');
        await click('Hide password');
        assert.equal(password.type, 'password');
        await setField('auth-pass', 'TestPassword123!');
        if (authCase === 'setup') await setField('auth-pass-confirm', 'TestPassword123!');
        (await find('button[type="submit"]')).click();
        await find('.app-list-row');
        assert.equal(authSubmission.path, '/api/auth/' + authCase);
        assert.equal(authSubmission.payload.email, 'test@example.test');
        assert.equal(authSubmission.payload.password, 'TestPassword123!');
        console.log('Auth ' + authCase + ' passed.');
    } else if (process.env.EMPTY_WORKSPACE) {
        await find('input[aria-label="Search Tasks"]');
        await find('.featured-templates-actions');
        assert.equal(document.querySelector('.app-list-row'), null);
        console.log('Empty workspace passed.');
    } else {
        await find('.app-list-row');
        const nav = await find('aside button[data-testid="sidebar-dashboard"]');
        assert.equal(nav.getAttribute('aria-current'), 'page');
        const create = await find('aside .bg-sidebar-create button');
        assert.equal(create.getAttribute('data-variant'), 'secondary', 'Create uses a neutral action rather than the selected navigation tone');
        assert.equal(create.hasAttribute('aria-current'), false);
        const path = nav.querySelector('.tactile-skin path');
        assert.ok(path.getAttribute('d'), 'Sidebar uses actual SoftBody geometry');
        const resting = path.getAttribute('d');
        nav.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }));
        await wait(() => path.getAttribute('d') !== resting, 'Pressed button deforms');
        nav.dispatchEvent(new KeyboardEvent('keyup', { key: ' ', bubbles: true }));
        document.documentElement.dataset.motion = 'reduce';
        await wait(() => path.getAttribute('d') === resting, 'Reduced motion restores the static capsule');
        delete document.documentElement.dataset.motion;
        assert.equal(document.querySelector('h1').textContent, 'Overview');
        assert.equal(document.querySelectorAll('.app-list-row').length, 2);
        const sort = await find('button[role="combobox"][aria-label="Sort Tasks"]');
        sort.focus();
        sort.click();
        await wait(() => sort.getAttribute('aria-expanded') === 'true', 'Sort opens');
        const nameOption = await wait(() => [...document.querySelectorAll('[role="option"]')].find(option => option.textContent.trim() === 'Name'), 'Sort by name');
        nameOption.click();
        await wait(() => sort.textContent.includes('Name') && sort.getAttribute('aria-expanded') === 'false', 'Sort choice updates');
        sort.click();
        await wait(() => sort.getAttribute('aria-expanded') === 'true', 'Sort reopens');
        sort.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
        await wait(() => sort.getAttribute('aria-expanded') === 'false', 'Escape dismisses sort menu');
        window.dispatchEvent(new KeyboardEvent('keydown', { key: '/', bubbles: true }));
        const search = await find('input[aria-label="Search Tasks"]');
        assert.equal(document.activeElement, search);
        Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(search, 'Example scrape');
        search.dispatchEvent(new Event('input', { bubbles: true }));
        await wait(() => document.querySelectorAll('.app-list-row').length === 1, 'Search filters task rows');
        Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(search, '');
        search.dispatchEvent(new Event('input', { bubbles: true }));
        await sleep(75);
        await click('Export');
        await click('Select All');
        await find('button:not([disabled])');
        assert.ok(document.body.textContent.includes('2 selected'));
        await click('Cancel');
        const createMenu = await find('button[aria-label="More Create Task options"]');
        createMenu.focus();
        createMenu.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true }));
        await wait(() => document.activeElement.textContent.includes('Create from a template'), 'ArrowUp opens Task creation menu at last option');
        document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }));
        await wait(() => document.activeElement.textContent.includes('Start from scratch'), 'ArrowDown wraps to first task creation option');
        document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
        await wait(() => createMenu.getAttribute('aria-expanded') === 'false' && document.activeElement === createMenu, 'Escape dismisses creation menu and restores focus');
        await click('Create Task');
        await find('.editor-top-bar');
        await find('.editor-action-bar .bg-action');
        const taskName = await find('input[placeholder="Task name"]');
        taskName.focus();
        Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(taskName, 'Saved workspace task');
        taskName.dispatchEvent(new Event('input', { bubbles: true }));
        await sleep(75);
        taskName.blur();
        await wait(() => savedTask?.id === 'saved-task' && location.pathname === '/tasks/saved-task', 'Named task should autosave and receive a server ID');
        assert.equal(savedTask.name, 'Saved workspace task');
        // Let asynchronous route rendering settle before interacting with the saved task.
        await sleep(150);
        const entry = await find('.canvas-execution-card');
        assert.equal(entry.querySelector('.execution-entry-title').textContent.trim(), 'On Execution');
        assert.equal(entry.querySelectorAll('button.bg-action').length, 2, 'Only entry edit/settings are buttons');
        assert.ok(!entry.querySelector('button[data-variant="primary"]'), 'The workflow node is not a primary action');
        const tools = await find('[role="group"][aria-label="Task tools"]');
        assert.deepEqual([...tools.querySelectorAll('button')].map(button => button.getAttribute('aria-label')), ['API', 'Schedule', 'Variables', 'Behavior', 'States', 'Version History']);
        assert.ok([...tools.querySelectorAll('button')].every(button => !button.disabled && button.type === 'button'), 'All six task tools are operable buttons');
        await click('Configure On Execution triggers and start settings');
        const entryDialog = await wait(() => [...document.querySelectorAll('dialog[open]')].find(dialog => document.getElementById(dialog.getAttribute('aria-labelledby'))?.textContent === 'On Execution'), 'On Execution dialog opens with accessible title');
        assert.ok(entryDialog.querySelector('.bg-chain'), 'Execution mode uses Bubblgum segmented control');
        // The native dialog has a 400ms entry transition. Wait before interacting with a nested dropdown.
        await sleep(450);
        const cookie = await find('button[role="combobox"][aria-label="Attached cookie state"]');
        cookie.focus();
        cookie.click();
        await wait(() => cookie.getAttribute('aria-expanded') === 'true', 'Cookie state selection opens');
        cookie.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
        await wait(() => cookie.getAttribute('aria-expanded') === 'false', 'Escape closes cookie dropdown');
        assert.ok(entryDialog.isConnected, 'Escape from the dropdown does not dismiss the execution dialog');
        entryDialog.querySelector('button[aria-label="Close"]').click();
        await wait(() => !entryDialog.isConnected, 'Close execution modal');
        await click('Open Results Drawer');
        assert.equal(document.querySelector('#task-results-content').hasAttribute('inert'), false);
        await click('Close Results Drawer');
        assert.equal(document.querySelector('#task-results-content').hasAttribute('inert'), true);
        (await find('[data-testid="sidebar-dashboard"]')).click();
        await find('.app-list-row');
        assert.ok([...document.querySelectorAll('.app-list-row')].some(row => row.textContent.includes('Saved workspace task')));
        (await find('button[aria-label^="Settings ("]')).click();
        await click('Appearance');
        await find('[aria-label="Accent color"]');
        assert.equal(document.documentElement.dataset.theme, 'dark', 'Legacy Solarized Dark maps to Dark');
        await click('Blue');
        assert.equal(document.documentElement.dataset.accent, 'blue');
        assert.equal(localStorage.getItem('figranium.accent'), 'blue');
        assert.equal(document.documentElement.dataset.theme, 'dark');
        assert.equal(document.querySelectorAll('.appearance-color').length, 5);
        await click('Light');
        await wait(() => document.documentElement.dataset.theme === 'light', 'Light selected');
        assert.equal(fixtures['/api/settings/theme'].theme, 'light');
        assert.equal(document.documentElement.dataset.accent, 'blue');
        await click('Auto');
        await wait(() => localStorage.getItem('figranium.theme') === 'auto', 'Auto selected');
        assert.equal(document.documentElement.dataset.accent, 'blue');
        assert.equal(document.querySelector('aside button[aria-current="page"]').getAttribute('aria-label'), 'Settings (Alt/Option + 5)');
        (await find('button[aria-label^="Executions ("]')).click();
        await click('Clear all');
        const confirm = await find('dialog[role="alertdialog"][open]');
        assert.ok(confirm.textContent.includes('Clear all executions?'));
        await click('Cancel');
        await wait(() => !confirm.isConnected, 'Cancel releases native alert dialog');
        console.log('Workspace, SoftBody motion, editor dropdowns, alert dialog, search, export, autosave and appearance passed.');
    }
} finally {
    window.close();
}
