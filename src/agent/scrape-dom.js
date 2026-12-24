const { Worker, isMainThread, parentPort, workerData } = require('node:worker_threads');
const MAX_HTML_BYTES = 8 * 1024 * 1024;
const USELESS_SELECTOR = 'script, style, svg, link, noscript';

function extractDom(html, selector, url) {
    // JSDOM's default settings do not execute scripts or fetch subresources.
    const { JSDOM } = require('jsdom');
    const dom = new JSDOM(html);
    try {
        const { document } = dom.window;
        const found = selector ? [...document.querySelectorAll(selector)] : [];
        const usedFallback = found.length === 0;
        const clean = node => node.querySelectorAll(USELESS_SELECTOR).forEach(el => el.remove());
        let productHtml;
        if (usedFallback) {
            clean(document.body);
            productHtml = document.body.innerHTML;
        } else {
            productHtml = found.map(el => { clean(el); return el.outerHTML; }).join('\n');
        }
        const links = [...document.querySelectorAll('a[href]')].map(el => {
            try { return new URL(el.getAttribute('href'), url).href; }
            catch { return null; }
        }).filter(href => href && /^https?:/.test(href));
        return { productHtml, usedFallback, title: document.title.trim(), links };
    } finally { dom.window.close(); }
}

function parseScrapeDom(html, selector, url) {
    if (typeof html !== 'string' || Buffer.byteLength(html, 'utf8') > MAX_HTML_BYTES) {
        return Promise.reject(new Error('Scrape HTML exceeded the 8 MiB parsing limit'));
    }
    return new Promise((resolve, reject) => {
        const worker = new Worker(__filename, { workerData: { html, selector, url }, resourceLimits: { maxOldGenerationSizeMb: 256, stackSizeMb: 4 } });
        const timer = setTimeout(() => { void worker.terminate(); reject(new Error('Scrape HTML parsing timed out')); }, 10_000);
        worker.once('message', message => { clearTimeout(timer); message.error ? reject(new Error(message.error)) : resolve(message.value); });
        worker.once('error', error => { clearTimeout(timer); reject(error); });
        worker.once('exit', code => { clearTimeout(timer); if (code !== 0) reject(new Error(`Scrape HTML parser exited (${code})`)); });
    });
}
if (!isMainThread) {
    try { parentPort.postMessage({ value: extractDom(workerData.html, workerData.selector, workerData.url) }); }
    catch (error) { parentPort.postMessage({ error: error.message }); }
}
module.exports = { parseScrapeDom };
