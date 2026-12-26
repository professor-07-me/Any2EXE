import yauzl from 'yauzl';
import { createWriteStream } from 'node:fs';
import { mkdir, stat } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { pipeline } from 'node:stream/promises';

export const LIMITS = { zipBytes: 500e6, entries: 10_000, totalBytes: 1e9 };
const RESERVED = /^(con|prn|aux|nul|com[0-9¹²³]|lpt[0-9¹²³]|conin\$|conout\$) *(\.|$)/i;

/** Extracts into an empty folder and returns relative file paths. Throws on anything unsafe. */
export async function safeExtract(zipPath: string, dest: string, limits = LIMITS): Promise<string[]> {
  if ((await stat(zipPath)).size > limits.zipBytes) throw new Error('ZIP is larger than the allowed size.');
  const zip = await new Promise<yauzl.ZipFile>((ok, fail) =>
    yauzl.open(zipPath, { lazyEntries: true, autoClose: false }, (e, z) => (e ? fail(new Error(`Not a readable ZIP: ${e.message}`)) : ok(z))));
  const files: string[] = [], seen = new Set<string>();
  let count = 0, total = 0;
  const extract = async (entry: yauzl.Entry) => {
    const name = entry.fileName, parts = name.replace(/\/$/, '').split('/');
    if (++count > limits.entries) throw new Error('ZIP has too many files.');
    if (parts.some((p) => !p || p === '.' || p === '..' || /[<>:"|?*\x00-\x1f]|[. ]$/.test(p) || RESERVED.test(p)))
      throw new Error(`Unsafe file name in ZIP: ${name}`);
    if (((entry.externalFileAttributes >>> 16) & 0o170000) === 0o120000) throw new Error(`ZIP contains a symbolic link: ${name}`);
    if (entry.generalPurposeBitFlag & 1) throw new Error('Password-protected ZIPs are not supported.');
    if ((total += entry.uncompressedSize) > limits.totalBytes) throw new Error('ZIP expands beyond the allowed size.');
    if (parts.includes('node_modules') || parts[0] === '__MACOSX' || name.endsWith('/')) return;
    const key = name.toLowerCase();
    if (seen.has(key)) throw new Error(`Duplicate file in ZIP: ${name}`);
    seen.add(key);
    const target = join(dest, ...parts);
    await mkdir(dirname(target), { recursive: true });
    const source = await new Promise<NodeJS.ReadableStream>((ok, fail) =>
      zip.openReadStream(entry, (e, s) => (e ? fail(e) : ok(s))));
    await pipeline(source, createWriteStream(target, { flags: 'wx' }));
    files.push(name);
  };
  try {
    await new Promise<void>((ok, fail) => {
      zip.on('error', fail).on('end', ok).on('entry', (e) => void extract(e).then(() => zip.readEntry(), fail));
      zip.readEntry();
    });
  } finally { zip.close(); }
  return files;
}
