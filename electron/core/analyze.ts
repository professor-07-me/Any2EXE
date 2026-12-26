import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { safeExtract } from './zip.js';
import { detectProjects } from './detect.js';

export async function analyzeZip(zipPath: string) {
  const dir = await mkdtemp(join(tmpdir(), 'any2exe-'));
  try {
    const files = await safeExtract(zipPath, dir);
    return { fileCount: files.length, projects: await detectProjects(dir, files) };
  } finally { await rm(dir, { recursive: true, force: true }); }
}
