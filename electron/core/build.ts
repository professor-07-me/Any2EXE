import { build, Platform, Arch } from 'app-builder-lib';
import { cp, mkdir, mkdtemp, open, rm, stat, writeFile, copyFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { safeExtract } from './zip.js';
import { detectProjects } from './detect.js';
import { findIcon } from './icon.js';
import { WRAPPER } from './wrapper.js';

export interface BuildRequest { zipPath: string; index: number; name: string; version: string; electronVersion: string; outDir: string }

export function validate(name: string, version: string) {
  if (!/^[A-Za-z0-9](?:[A-Za-z0-9 _-]{0,48}[A-Za-z0-9])?$/.test(name)) throw new Error('App name: use letters, numbers, spaces, - or _ (up to 50).');
  if (!/^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(version)) throw new Error('Version must look like 1.0.0.');
}

/** Builds a Windows x64 NSIS installer from a static HTML project and returns its path. */
export async function buildHtml(req: BuildRequest): Promise<{ file: string; icon: string | null }> {
  validate(req.name, req.version);
  const work = await mkdtemp(join(tmpdir(), 'any2exe-build-'));
  const proc = process as NodeJS.Process & { noAsar?: boolean };
  proc.noAsar = true; // Electron's fs would otherwise open .asar files as folders
  try {
    const src = join(work, 'src'), appDir = join(work, 'app');
    await mkdir(src);
    const files = await safeExtract(req.zipPath, src);
    const project = (await detectProjects(src, files))[req.index];
    if (project?.type !== 'Static HTML' || !project.entry) throw new Error('Only static HTML projects can be built so far.');
    await cp(join(src, project.folder), join(appDir, 'site'), { recursive: true });
    const entry = project.folder === '.' ? project.entry : project.entry.slice(project.folder.length + 1);
    const id = req.name.toLowerCase().replace(/[ _]+/g, '-');
    await writeFile(join(appDir, 'package.json'), JSON.stringify({ name: id, productName: req.name, version: req.version, description: req.name, author: 'Any2EXE user', main: 'main.cjs' }));
    await writeFile(join(appDir, 'main.cjs'), WRAPPER.replace('__ENTRY__', () => JSON.stringify(entry)));
    // Icon paths are relative to the chosen project folder.
    const prefix = project.folder === '.' ? '' : `${project.folder}/`;
    const found = await findIcon(join(src, project.folder), files.filter((f) => f.startsWith(prefix)).map((f) => f.slice(prefix.length)), entry);
    const iconPath = join(work, 'icon.ico'); // outside appDir, removed with the work folder
    if (found) await writeFile(iconPath, found.ico);
    await build({
      projectDir: appDir,
      targets: Platform.WINDOWS.createTarget(['nsis'], Arch.x64),
      publish: 'never',
      config: {
        appId: `app.any2exe.generated.${id}`, electronVersion: req.electronVersion, npmRebuild: false,
        directories: { output: join(work, 'out') }, files: ['**/*'],
        artifactName: '${productName}-Setup-${version}.${ext}',
        ...(found && { win: { icon: iconPath } }),
        nsis: { ...(found && { installerIcon: iconPath, uninstallerIcon: iconPath }), oneClick: false, allowToChangeInstallationDirectory: true, createDesktopShortcut: true, createStartMenuShortcut: true },
      },
    });
    const file = `${req.name}-Setup-${req.version}.exe`, made = join(work, 'out', file);
    const handle = await open(made);
    const head = Buffer.alloc(2);
    await handle.read(head, 0, 2, 0).finally(() => handle.close());
    if (head.toString() !== 'MZ' || (await stat(made)).size < 10e6) throw new Error('The installer failed verification.');
    await mkdir(req.outDir, { recursive: true });
    await copyFile(made, join(req.outDir, file));
    return { file: join(req.outDir, file), icon: found?.source ?? null };
  } finally {
    await rm(work, { recursive: true, force: true }).finally(() => { proc.noAsar = false; });
  }
}
