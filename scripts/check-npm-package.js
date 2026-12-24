'use strict';

const { spawnSync } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const pkg = require('../package.json');

// Run after npm run build. Inspect the npm payload without installing it or
// launching browsers, servers, or any package lifecycle hooks.
const root = path.resolve(__dirname, '..');
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const pack = spawnSync(npm, ['pack', '--dry-run', '--json', '--ignore-scripts', '--offline'], {
  cwd: root,
  encoding: 'utf8',
  shell: process.platform === 'win32',
});
if (pack.error || pack.status !== 0) {
  console.error(pack.error?.message || pack.stderr || 'Could not inspect npm package.');
  process.exit(1);
}

const [manifest] = JSON.parse(pack.stdout);
const paths = new Set(manifest.files.map(file => file.path));
const required = [
  pkg.bin.figranium,
  'server.js',
  'stealth-chromium.js',
  'src/agent/scrape-dom.js',
  'src/agent/figranite/index.js',
  'dist/index.html',
  'src/server/storage.js',
  'src/server/routes/health.js',
  'src/server/routes/tasks.js',
  'src/agent/execution-control.js',
  ...(pkg.main ? [pkg.main.replace(/^\.\//, '')] : []),
];
const missing = required.filter(file => !paths.has(file));
if (missing.length) {
  console.error('npm package is not ready to publish. Missing files:');
  for (const file of missing) console.error(`  - ${file}`);
  process.exitCode = 1;
} else {
  console.log(`${manifest.name}@${manifest.version}: npm package contains all checked release files.`);
  // Verify the actual archive, not just a manually curated file list. Reuse the
  // installed dependencies without executing lifecycle scripts or downloading browsers.
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'figranium-pack-'));
  try {
    const run = (command, args, cwd) => {
      const result = spawnSync(command, args, { cwd, encoding: 'utf8', shell: process.platform === 'win32' && command === npm });
      if (result.error || result.status !== 0) throw new Error(result.error?.message || result.stderr || result.stdout || `${command} failed`);
      return result.stdout;
    };
    const archive = JSON.parse(run(npm, ['pack', '--json', '--ignore-scripts', '--offline', '--pack-destination', dir], root))[0].filename;
    run('tar', ['-xzf', path.join(dir, archive), '-C', dir], root);
    const packed = path.join(dir, 'package');
    fs.symlinkSync(path.join(root, 'node_modules'), path.join(packed, 'node_modules'), 'junction');
    run(process.execPath, ['-e', 'const assert=require("node:assert/strict");const agent=require(".");assert.equal(typeof agent.runFigranite,"function");assert.equal(typeof require("./scrape").runScrape,"function");assert.equal(typeof require("./headful").runHeadful,"function");'], packed);
    const help = run(process.execPath, ['bin/cli.js', '--help'], packed);
    if (!help.includes('Figranium Browsers CLI')) throw new Error('Packed CLI help is unavailable');
    console.log('Packed agent, scraper, headful runtime and CLI import successfully.');
  } catch (error) {
    console.error('Packaged runtime smoke failed:', error.message);
    process.exitCode = 1;
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}
