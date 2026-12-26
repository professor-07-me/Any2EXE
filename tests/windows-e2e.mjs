// Windows only: build the sample installer, install, launch, check, uninstall.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { _electron } from 'playwright-core';

assert.equal(process.platform, 'win32', 'This test must run on Windows.');
const name = 'Any2EXE E2E Sample';
const zipPath = fileURLToPath(new URL('fixtures/site.zip', import.meta.url));
const hash = () => createHash('sha256').update(readFileSync(zipPath)).digest('hex');
const folder = (id) => execFileSync('powershell', ['-NoProfile', '-Command', `[Environment]::GetFolderPath('${id}')`]).toString().trim();
const shortcuts = [join(folder('Desktop'), `${name}.lnk`), join(folder('Programs'), `${name}.lnk`)];
const step = (s) => console.log('PASS', s);

const before = hash();
// Install Any2EXE itself (from `npm run dist`) and convert through its UI.
const dist = fileURLToPath(new URL('../release', import.meta.url));
const own = readdirSync(dist).find((f) => /^Any2EXE Setup .*\.exe$/.test(f));
assert.ok(own, 'Run `npm run dist` first.');
const ownDir = join(tmpdir(), 'a2e-self');
const outDir = join(tmpdir(), 'a2e-output');
mkdirSync(outDir, { recursive: true });
execFileSync(join(dist, own), ['/S', `/D=${ownDir}`], { windowsVerbatimArguments: true, timeout: 180000 });
step('Any2EXE installed');

const converter = await _electron.launch({ executablePath: join(ownDir, 'Any2EXE.exe') });
try {
  const page = await converter.firstWindow();
  const answer = (path) => converter.evaluate(({ dialog }, p) => { dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [p] }); }, path);
  await page.getByRole('button', { name: 'Convert Project to EXE' }).click();
  await answer(zipPath);
  await page.getByRole('button', { name: 'Choose ZIP' }).click();
  await page.getByRole('button', { name: 'Analyse project' }).click();
  await page.getByLabel('App name').fill(name);
  await answer(outDir);
  await page.getByRole('button', { name: 'Build installer' }).click();
  const result = page.locator('[role=status], [role=alert]').first();
  await result.waitFor({ timeout: 600000 });
  assert.equal(await result.getAttribute('role'), 'status', await result.innerText());
} finally { await converter.close(); }
const setup = join(outDir, `${name}-Setup-1.0.0.exe`);
assert.ok(existsSync(setup));
assert.equal(hash(), before);
mkdirSync('sample-output', { recursive: true });
copyFileSync(setup, join('sample-output', `${name}-Setup-1.0.0.exe`));
step('installed Any2EXE built the installer, source ZIP unchanged');

const dir = join(tmpdir(), 'a2e-install');
const exe = join(dir, `${name}.exe`);
execFileSync(setup, ['/S', `/D=${dir}`], { windowsVerbatimArguments: true, timeout: 180000 });
assert.ok(existsSync(exe)); shortcuts.forEach((s) => assert.ok(existsSync(s), s)); step('installed with shortcuts');

const app = await _electron.launch({ executablePath: exe });
try {
  const page = await app.firstWindow();
  await page.waitForFunction(() => document.querySelector('#o')?.textContent === 'loaded');
  assert.equal(await page.locator('h1').evaluate((e) => getComputedStyle(e).color), 'rgb(1, 2, 3)');
  await page.waitForFunction(() => document.querySelector('img').naturalWidth > 0);
  await page.click('a'); await page.waitForURL('**/two.html');
  assert.equal(await page.locator('h1').innerText(), 'second');
  step('HTML, CSS, JavaScript, image and navigation');
} finally { await app.close(); }

execFileSync(join(dir, `Uninstall ${name}.exe`), ['/S'], { timeout: 180000 });
for (let i = 0; i < 60 && [exe, ...shortcuts].some(existsSync); i++) await sleep(1000);
[exe, ...shortcuts].forEach((p) => assert.ok(!existsSync(p), `still present: ${p}`));
step('uninstalled');

execFileSync(join(ownDir, 'Uninstall Any2EXE.exe'), ['/S'], { timeout: 180000 });
for (let i = 0; i < 60 && existsSync(join(ownDir, 'Any2EXE.exe')); i++) await sleep(1000);
assert.ok(!existsSync(join(ownDir, 'Any2EXE.exe')));
step('Any2EXE uninstalled');
