const { test } = require('node:test');
const assert = require('node:assert/strict');
const { parseScrapeDom } = require('../src/agent/scrape-dom');
const html = '<!doctype html><html><head><title>Fixture</title></head><body><div class="product"><a href="/item">One</a><script>throw new Error("do not execute")</script></div><div class="product">Two</div><a href="mailto:test@example.test">Email</a></body></html>';
test('standard CSS selection, clean HTML, safe static parsing and links', async () => {
    const result = await parseScrapeDom(html, '.product:first-child', 'https://example.test/shop');
    assert.equal(result.title, 'Fixture');
    assert.equal(result.productHtml, '<div class="product"><a href="/item">One</a></div>');
    assert.equal(result.usedFallback, false);
    assert.deepEqual(result.links, ['https://example.test/item']);
});
test('fallback and full selector matches remain supported', async () => {
    const fallback = await parseScrapeDom(html, '.missing', 'https://example.test');
    assert.equal(fallback.usedFallback, true);
    assert.match(fallback.productHtml, /Two/);
    assert.doesNotMatch(fallback.productHtml, /<script>/);
    const multi = await parseScrapeDom(html, '.product', 'https://example.test');
    assert.match(multi.productHtml, /<\/div>\n<div/);
});
test('invalid selectors and oversized HTML return errors', async () => {
    await assert.rejects(parseScrapeDom(html, '[', 'https://example.test'));
    await assert.rejects(parseScrapeDom('a'.repeat(8 * 1024 * 1024 + 1), null, 'https://example.test'), /limit/);
});

test('redirects reject private networks and strip cross-origin credentials', async () => {
    const { validateScrapeRedirect, guardedDnsLookup } = require('../scrape');
    await assert.rejects(validateScrapeRedirect({ url: new URL('http://127.0.0.1/'), headers: {} }, { url: 'https://example.test/' }), /private network/);
    await assert.rejects(new Promise((resolve, reject) => guardedDnsLookup('localhost', { all: true }, (error, address) => error ? reject(error) : resolve(address))), /private network/);
    const options = { url: new URL('http://8.8.8.8/'), headers: { 'x-api-key': 'fixture', authorization: 'fixture', cookie: 'fixture', accept: 'text/html' } };
    await validateScrapeRedirect(options, { url: 'https://example.test/' });
    assert.deepEqual(options.headers, { accept: 'text/html' });
});
