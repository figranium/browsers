// Run after npm run build. Exercise the bundled app against in-memory workspace fixtures.
import { JSDOM } from 'jsdom';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { setTimeout as sleep } from 'node:timers/promises';

const { window } = new JSDOM('<div id="root"></div>', { url: 'https://workspace.test/', pretendToBeVisual: true });
for (const key of ['window', 'document', 'location', 'history', 'localStorage', 'sessionStorage', 'navigator', 'HTMLElement', 'Element', 'Node', 'HTMLInputElement', 'HTMLTextAreaElement', 'SVGElement', 'MutationObserver', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'CustomEvent', 'Event', 'MouseEvent', 'KeyboardEvent']) {
    Object.defineProperty(globalThis, key, { value: window[key], configurable: true });
}
globalThis.matchMedia = window.matchMedia = () => ({matches: false, addEventListener() {}, removeEventListener() {}});
globalThis.ResizeObserver = window.ResizeObserver = class { observe() {} disconnect() {} unobserve() {} };
globalThis.IntersectionObserver = window.IntersectionObserver = ResizeObserver;
globalThis.EventSource = window.EventSource = class { close() {} addEventListener() {} };
window.HTMLDialogElement.prototype.showModal ??= function () { this.open = true; };
window.HTMLDialogElement.prototype.close ??= function () { this.open = false; };
window.Element.prototype.scrollIntoView = () => {};
window.Element.prototype.animate = () => ({cancel() {}, finished: Promise.resolve()});
window.HTMLCanvasElement.prototype.getContext = () => new Proxy({}, { get: () => () => {} });
const fixtures = {
    '/api/auth/me': {authenticated: true, user: {id:'demo', name:'Demo'}},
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
    const entry = readFileSync('dist/index.html','utf8').match(/src="(\/assets\/index-[^"]+\.js)"/)[1];
    await import('../dist' + entry);
    if (authCase) {
        const setField = async (name, value) => {
            const field = await find('input[name="' + name + '"]');
            Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(field, value);
            field.dispatchEvent(new Event('input', { bubbles: true }));
            await sleep(25);
        };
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
        await find('.task-row');
        assert.equal(authSubmission.path, '/api/auth/' + authCase);
        assert.equal(authSubmission.payload.email, 'test@example.test');
        assert.equal(authSubmission.payload.password, 'TestPassword123!');
        console.log('Auth ' + authCase + ' passed.');
    } else if (process.env.EMPTY_WORKSPACE) {
        await find('input[aria-label="Search Tasks"]');
        await find('.featured-templates-actions');
        assert.equal(document.querySelector('.task-stack'), null);
        console.log('Empty workspace passed.');
    } else {
        await find('.task-row');
        assert.equal(document.querySelectorAll('.task-row').length, 2);
        assert.equal((await find('.recent-runs a:not(.all-runs)')).pathname, '/executions/r1');
        window.dispatchEvent(new KeyboardEvent('keydown', { key: '/', bubbles: true }));
        assert.equal(document.activeElement.getAttribute('aria-label'), 'Search Tasks');
        document.activeElement.blur();
        await click('Scheduled');
        assert.equal(document.querySelectorAll('.task-row').length, 1);
        assert.match(document.querySelector('.task-row').textContent, /Example scrape/);
        await click('All');
        await click('Export');
        await find('dialog[open] .export-options');
        await click('Select all');
        assert.equal(document.querySelectorAll('.export-options [aria-pressed=true]').length, 2);
        await click('Cancel');
        await wait(() => !document.querySelector('dialog[open]'), 'Export closed');
        document.querySelector('.recent-runs a').click();
        await find('.run-facts');
        await click('Cabinets');
        await find('.cabinet-list [aria-pressed=true]');
        await click('Templates');
        await find('.templates-toolbar');
        await click('Shopping');
        await click('Vault');
        await find('[aria-label="Vault contents"]');
        await click('Executions');
        await find('[aria-label="Run source"]');
        await click('Schedule');
        await click('Settings');
        await click('Appearance');
        await click('Dark');
        assert.equal(document.documentElement.dataset.theme, 'dark');
        await click('Tasks');
        await click('Create Task');
        await find('.studio-head');
        await find('.studio-dock');
        const taskName = await find('input[aria-label="Task name"]');
        taskName.focus();
        Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(taskName, 'Saved workspace task');
        taskName.dispatchEvent(new Event('input', { bubbles: true }));
        await sleep(75);
        taskName.blur();
        await wait(() => savedTask?.id === 'saved-task' && location.pathname === '/tasks/saved-task', 'Named task should autosave and receive a server ID');
        assert.equal(savedTask.name, 'Saved workspace task');
        await click('Variables');
        await find('#task-settings-title');
        await find('[aria-label="Task settings sections"]');
        await click('Behavior');
        await click('Close settings');
        await click('Open Results Drawer');
        assert.equal(document.querySelector('#task-results-content').hasAttribute('inert'), false);
        await click('Close Results Drawer');
        assert.equal(document.querySelector('#task-results-content').hasAttribute('inert'), true);
        await click('Back to tasks');
        await find('.task-stack');
        assert.ok([...document.querySelectorAll('.task-row')].some(row => row.textContent.includes('Saved workspace task')));
        console.log('Workspace navigation, tasks, filters, appearance and editor passed.');
    }
} finally {
    window.close();
}
