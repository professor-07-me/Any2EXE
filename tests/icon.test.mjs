import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import sharp from 'sharp';
import decodeIco from 'decode-ico';
import { findIcon } from '../dist-electron/core/icon.js';
import { safeExtract } from '../dist-electron/core/zip.js';

const png = await sharp({ create: { width: 300, height: 150, channels: 4, background: '#c00' } }).png().toBuffer();
async function run(files, html = '') {
  const base = await mkdtemp(join(tmpdir(), 'icon-')), root = join(base, 'x');
  await writeFile(join(base, 'secret.png'), png); // outside the project
  for (const [name, data] of Object.entries({ 'index.html': html, ...files })) {
    await mkdir(dirname(join(root, name)), { recursive: true });
    await writeFile(join(root, name), data);
  }
  return findIcon(root, ['index.html', ...Object.keys(files)], 'index.html');
}
for (const name of ['assets/logo.png', 'public/logo.png'])
  test(`uses ${name} and writes all sizes without stretching`, async () => {
    const found = await run({ [name]: png });
    assert.equal(found.source, name);
    const images = decodeIco(found.ico);
    assert.deepEqual(images.map((i) => i.width), [16, 32, 48, 64, 128, 256]);
    const { data } = await sharp(Buffer.from(images[5].data)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    assert.equal(data[3], 0); // transparent padding above a wide logo
  });
test('reads favicon.ico', async () => {
  const { ico } = await run({ 'assets/logo.png': png });
  assert.equal((await run({ 'favicon.ico': ico })).source, 'favicon.ico');
});
test('priority and HTML links', async () => {
  assert.equal((await run({ 'favicon.png': png, 'assets/icon.png': png })).source, 'assets/icon.png');
  assert.equal((await run({ 'img/brand.png': png, 'deep/logo.png': png }, '<link rel="icon" href="./img/brand.png?v=2">')).source, 'img/brand.png');
});
test('no logo, banners and corrupted files fall back', async () => {
  assert.equal(await run({ 'banner.png': png }), null);
  assert.equal(await run({ 'assets/logo.png': 'broken', 'favicon.ico': 'broken' }), null);
  assert.equal((await run({ 'assets/logo.png': 'broken', 'favicon.png': png })).source, 'favicon.png');
});
test('ignores paths outside the project', async () => {
  assert.equal(await run({}, '<link rel="icon" href="../secret.png">'), null);
});
test("works from a real ZIP", { skip: process.platform === "win32" }, async () => {
  const base = await mkdtemp(join(tmpdir(), 'iconzip-')), zip = join(base, 'a.zip'), out = join(base, 'x');
  await writeFile(join(base, 'logo.png'), png);
  execFileSync('python3', ['-c', 'import zipfile,sys\nz=zipfile.ZipFile(sys.argv[1],"w");z.writestr("index.html","x");z.write(sys.argv[2],"assets/logo.png")', zip, join(base, 'logo.png')]);
  await mkdir(out);
  assert.equal((await findIcon(out, await safeExtract(zip, out), 'index.html')).source, 'assets/logo.png');
});
