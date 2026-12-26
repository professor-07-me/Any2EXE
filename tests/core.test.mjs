import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { analyzeZip } from '../dist-electron/core/analyze.js';
import { safeExtract, LIMITS } from '../dist-electron/core/zip.js';
const fx = (n) => fileURLToPath(new URL(`fixtures/${n}.zip`, import.meta.url));
const types = async (n) => (await analyzeZip(fx(n))).projects.map((p) => `${p.folder}:${p.type}`);

test('detects projects', async () => {
  assert.deepEqual(await types('html'), ['site:Static HTML']);
  assert.deepEqual(await types('react'), ['.:React']);
  assert.deepEqual(await types('multi'), ['a:Static HTML', 'b:Static HTML']);
});
for (const [n, msg] of [['slip', /relative path/], ['winslip', /relative path/], ['winmixed', /relative path/], ['windrive', /absolute path/], ['winunc', /absolute path/], ['winreserved', /Unsafe/], ['dupe', /Duplicate/], ['symlink', /symbolic/], ['broken', /Not a readable/]])
  test(`rejects ${n}`, () => assert.rejects(analyzeZip(fx(n)), msg));
test('enforces limits', async () => {
  for (const limits of [{ ...LIMITS, entries: 1 }, { ...LIMITS, totalBytes: 3 }])
    await assert.rejects(safeExtract(fx('html'), await mkdtemp(`${tmpdir()}/t-`), limits));
});

test('generated app registers its scheme before ready', async () => {
  const { WRAPPER } = await import('../dist-electron/core/wrapper.js');
  const register = WRAPPER.indexOf('registerSchemesAsPrivileged(');
  assert.ok(register >= 0 && register < WRAPPER.indexOf('whenReady('));
});
