// Run on Windows: npm run sample  -> writes sample-output/Sample-Setup-1.0.0.exe
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { buildHtml } from '../dist-electron/core/build.js';
const electronVersion = createRequire(import.meta.url)('electron/package.json').version;
console.log(await buildHtml({ zipPath: fileURLToPath(new URL('fixtures/site.zip', import.meta.url)), index: 0, name: 'Sample', version: '1.0.0', electronVersion, outDir: 'sample-output' }));
