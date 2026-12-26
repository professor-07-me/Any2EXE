import { useState } from 'react';
import type { Project } from '../electron/core/types';

type Zip = { name: string; size: number };
type Report = { fileCount: number; projects: Project[] };
declare global { interface Window { any2exe: {
  version(): Promise<string>; pick(): Promise<Zip | null>; drop(f: File): Promise<Zip>; clear(): Promise<void>; analyze(): Promise<Report>;
  build(o: { index: number; name: string; version: string }): Promise<{ file: string; icon: string | null } | null>;
} } }
const btn = 'rounded-sm border border-line px-4 py-2 hover:bg-line disabled:opacity-50';

export default function Import() {
  const [zip, setZip] = useState<Zip>();
  const [report, setReport] = useState<Report>();
  const [chosen, setChosen] = useState(0);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const run = async (task: () => Promise<void>) => {
    if (busy) return;
    setBusy(true); setError(''); setOutput('');
    try { await task(); }
    catch (e) { setError(String(e instanceof Error ? e.message : e).replace(/^Error invoking remote method '.*?': (Error: )?/, '')); }
    finally { setBusy(false); }
  };
  const load = (get: () => Promise<Zip | null>) => run(async () => {
    try { const z = await get(); if (z) { setZip(z); setReport(undefined); } }
    catch (e) { setZip(undefined); setReport(undefined); throw e; }
  });
  const [name, setName] = useState('My App');
  const [version, setVersion] = useState('1.0.0');
  const [output, setOutput] = useState('');
  const project = report?.projects[chosen];
  return (
    <section className="mt-8 max-w-2xl" onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) void load(() => window.any2exe.drop(f)); }}>
      <div className="border-2 border-dashed border-line p-8">
        <p className="mb-4">{zip ? `${zip.name} (${(zip.size / 1024 / 1024).toFixed(2)} MB)` : 'Drop a project ZIP here.'}</p>
        <div className="flex gap-3">
          <button className={btn} disabled={busy} onClick={() => load(window.any2exe.pick)}>{zip ? 'Replace ZIP' : 'Choose ZIP'}</button>
          {zip && <button className={btn} disabled={busy} onClick={() => run(async () => { await window.any2exe.clear(); setZip(undefined); setReport(undefined); })}>Remove</button>}
          {zip && <button className={btn} disabled={busy} onClick={() => run(async () => { setReport(undefined); setChosen(0); setReport(await window.any2exe.analyze()); })}>{busy ? 'Working…' : 'Analyse project'}</button>}
        </div>
      </div>
      {error && <p role="alert" className="mt-4 text-tape">{error}</p>}
      {report && !project && <p className="mt-4">No web project found. Add an index.html and ZIP the folder again.</p>}
      {report && report.projects.length > 1 && (
        <label className="mt-4 block">Project folder{' '}
          <select className="border border-line bg-side p-1" value={chosen} onChange={(e) => setChosen(Number(e.target.value))}>
            {report.projects.map((p, i) => <option key={i} value={i}>{p.folder === '.' ? p.name : `${p.folder} (${p.name})`}</option>)}
          </select>
        </label>)}
      {project && <dl className="mt-6 grid grid-cols-[10rem_1fr] gap-y-2">
        <dt className="text-mute">Type</dt><dd>{project.type}</dd>
        <dt className="text-mute">Name</dt><dd>{project.name}</dd>
        <dt className="text-mute">Entry file</dt><dd>{project.entry ?? 'Not found'}</dd>
        <dt className="text-mute">Build script</dt><dd>{project.buildCommand ?? 'None'}</dd>
        <dt className="text-mute">Files in ZIP</dt><dd>{report!.fileCount}</dd>
        <dt className="text-mute">Warnings</dt><dd>{project.warnings.join(' ') || 'None'}</dd>
      </dl>}
      {project?.type === 'Static HTML' && <div className="mt-6 flex flex-wrap items-end gap-3">
        <label>App name<input className="block border border-line bg-side p-2" value={name} onChange={(e) => setName(e.target.value)} /></label>
        <label>Version<input className="block w-28 border border-line bg-side p-2" value={version} onChange={(e) => setVersion(e.target.value)} /></label>
        <button className={btn} disabled={busy} onClick={() => run(async () => { const r = await window.any2exe.build({ index: chosen, name, version }); if (r) setOutput(`Installer saved to ${r.file}. ${r.icon ? `Icon: ${r.icon}` : 'No suitable custom icon was found, so the default icon was used.'}`); })}>{busy ? 'Working…' : 'Build installer'}</button>
      </div>}
      {project && project.type !== 'Static HTML' && <p className="mt-4">Building {project.type} projects isn’t supported yet.</p>}
      {output && <p role="status" className="mt-4">{output}</p>}
    </section>
  );
}
