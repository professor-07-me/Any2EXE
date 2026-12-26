import { readFile, stat } from 'node:fs/promises';
import { join, posix } from 'node:path';
import sharp from 'sharp';
import decodeIco from 'decode-ico';

const SIZES = [16, 32, 48, 64, 128, 256];
const FIXED = ['assets/logo.png', 'assets/icon.png', 'public/logo.png', 'public/icon.png', 'favicon.ico', 'favicon.png'];
const NAMED = /^(logo|icon|app-?icon|favicon|apple-touch-icon)([-_]?\d+(x\d+)?)?\.(png|jpe?g|webp|ico)$/i;

/** Ordered candidates: fixed paths, then HTML <link> icons, then other logo/icon names. Only listed project files qualify. */
async function candidates(root: string, files: string[], entry: string) {
  const byName = new Map(files.map((f) => [f.toLowerCase(), f]));
  const linked: string[] = [];
  if ((await stat(join(root, entry))).size <= 2e6) {
    for (const [tag] of (await readFile(join(root, entry), 'utf8')).matchAll(/<link\b[^>]*>/gi)) {
      const rel = /\srel\s*=\s*["']([^"']*)/i.exec(tag)?.[1].toLowerCase();
      let href = /\shref\s*=\s*["']([^"']*)/i.exec(tag)?.[1].split(/[?#]/)[0];
      if (!href || !/^(shortcut icon|icon|apple-touch-icon(-precomposed)?)$/.test(rel ?? '') || /^([a-z]+:|\/\/)/i.test(href)) continue;
      try { href = decodeURIComponent(href); } catch { continue; }
      linked.push(href.startsWith('/') ? posix.normalize(href.slice(1)) : posix.join(posix.dirname(entry), href));
    }
  }
  const named = files.filter((f) => NAMED.test(posix.basename(f)))
    .sort((a, b) => a.split('/').length - b.split('/').length || (a < b ? -1 : 1));
  return [...new Set([...FIXED, ...linked, ...named].map((f) => byName.get(f.toLowerCase())).filter((f): f is string => !!f))];
}

async function toSharp(data: Buffer, isIco: boolean) {
  const limit = { limitInputPixels: 40e6 };
  if (!isIco) {
    const image = sharp(data, limit);
    if (!['png', 'jpeg', 'webp'].includes((await image.metadata()).format ?? '')) throw new Error('Unsupported image format.');
    return image;
  }
  const best = decodeIco(data).sort((a, b) => b.width - a.width)[0];
  return best.type === 'png' ? sharp(Buffer.from(best.data), limit)
    : sharp(Buffer.from(best.data), { raw: { width: best.width, height: best.height, channels: 4 } });
}

/** ICO container holding one PNG per size (supported since Windows Vista). */
function packIco(pngs: Buffer[]) {
  const head = Buffer.alloc(6 + 16 * pngs.length);
  head.writeUInt16LE(1, 2);
  head.writeUInt16LE(pngs.length, 4);
  let offset = head.length;
  pngs.forEach((png, i) => {
    const at = 6 + 16 * i;
    head.writeUInt8(SIZES[i] % 256, at);
    head.writeUInt8(SIZES[i] % 256, at + 1);
    head.writeUInt16LE(1, at + 4);
    head.writeUInt16LE(32, at + 6);
    head.writeUInt32LE(png.length, at + 8);
    head.writeUInt32LE(offset, at + 12);
    offset += png.length;
  });
  return Buffer.concat([head, ...pngs]);
}

/** Returns the first usable candidate converted to ICO, or null. Bad images are skipped, never fatal. */
export async function findIcon(root: string, files: string[], entry: string): Promise<{ source: string; ico: Buffer } | null> {
  for (const source of await candidates(root, files, entry)) {
    try {
      const path = join(root, source);
      if ((await stat(path)).size > 10e6) continue;
      const image = await toSharp(await readFile(path), /\.ico$/i.test(source));
      const { data, info } = await image.png().toBuffer({ resolveWithObject: true });
      if (Math.max(info.width, info.height) / Math.min(info.width, info.height) > 4) continue; // banner shaped
      const pngs = await Promise.all(SIZES.map((s) =>
        sharp(data).resize(s, s, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).ensureAlpha().png().toBuffer()));
      const ico = packIco(pngs);
      if (decodeIco(ico).length !== SIZES.length) continue;
      return { source, ico };
    } catch { /* corrupted or unsupported: try the next candidate */ }
  }
  return null;
}
