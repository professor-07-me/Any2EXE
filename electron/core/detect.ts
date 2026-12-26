import { readFile } from 'node:fs/promises';
import { join, posix } from 'node:path';

import type { Project } from './types.js';
const FRAMEWORKS = [['next', 'Next.js'], ['@angular/core', 'Angular'], ['@sveltejs/kit', 'SvelteKit'], ['svelte', 'Svelte'], ['vue', 'Vue'], ['react', 'React'], ['vite', 'Vite']];
const SERVERS = ['express', 'koa', 'fastify', '@nestjs/core'];

export async function detectProjects(root: string, files: string[]): Promise<Project[]> {
  const dirs = [...new Set(files.filter((f) => /(^|\/)(package\.json|index\.html?)$/i.test(f)).map((f) => posix.dirname(f)))]
    .sort((a, b) => (a === '.' ? -1 : b === '.' ? 1 : a.split('/').length - b.split('/').length));
  const found: Project[] = [];
  const inside = (dir: string) => found.some((p) => p.folder === '.' || dir.startsWith(p.folder + '/'));
  const make = (folder: string, type: string, extra: Partial<Project> = {}): Project =>
    ({ folder, type, name: folder === '.' ? 'Project' : posix.basename(folder), warnings: [], ...extra });
  for (const dir of dirs) {
    if (inside(dir)) continue;
    const at = (n: string) => files.find((f) => f.toLowerCase() === posix.join(dir, n));
    const lower = (n: string) => files.find((f) => f.toLowerCase() === posix.join(dir, n).toLowerCase());
    const entry = lower('index.html') ?? lower('index.htm');
    let pkg: any;
    if (at('package.json')) {
      try { pkg = JSON.parse(await readFile(join(root, at('package.json')!), 'utf8')); }
      catch { found.push(make(dir, 'Unknown', { warnings: ['package.json is not valid JSON.'] })); continue; }
    }
    const deps = { ...pkg?.dependencies, ...pkg?.devDependencies };
    const framework = FRAMEWORKS.find(([d]) => d in deps)?.[1];
    const server = SERVERS.find((d) => d in deps);
    const script: string | undefined = pkg?.scripts?.build;
    if (!entry && !framework && !server && !script) continue; // e.g. a workspace root
    const type = server ? 'Server application' : framework ?? (script ? 'Node web project' : 'Static HTML');
    const p = make(dir, type, { entry, buildCommand: script });
    if (pkg?.name) p.name = String(pkg.name);
    if (server) p.warnings.push(`Uses ${server}: a backend server cannot be packaged as a static app.`);
    else if (type !== 'Static HTML' && !script) p.warnings.push('No "build" script in package.json.');
    if (type === 'Next.js') p.warnings.push('Only a static export could ever be supported.');
    found.push(p);
  }
  if (!found.length) for (const f of files.filter((f) => /\.html?$/i.test(f)))
    found.push({ folder: posix.dirname(f), name: posix.basename(f), type: 'Static HTML', entry: f, warnings: ['No index.html; confirm this is the start page.'] });
  return found;
}
