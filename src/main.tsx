import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Home, FilePlus2, History, Settings, Info, type LucideIcon } from 'lucide-react';
import './styles.css';
import logo from './assets/logo.png';
import Import from './Import';

type View = 'Home' | 'New Conversion' | 'Build History' | 'Settings' | 'About';
const nav: [View, LucideIcon][] = [['Home', Home], ['New Conversion', FilePlus2], ['Build History', History], ['Settings', Settings], ['About', Info]];
const stages = ['Check ZIP', 'Extract', 'Analyse', 'Build', 'Package', 'Verify'];

function App() {
  const [view, setView] = useState<View>('Home');
  const [theme, setTheme] = useState(() => localStorage.getItem('theme') ?? 'dark');
  const [version, setVersion] = useState('');
  useEffect(() => { document.documentElement.dataset.theme = theme; localStorage.setItem('theme', theme); }, [theme]);
  useEffect(() => { void window.any2exe?.version().then(setVersion); }, []);

  return (
    <div className="grid h-screen grid-cols-[13rem_1fr]">
      <nav className="flex flex-col gap-1 border-r border-line bg-side p-3">
        <strong className="flex items-center gap-2 px-3 py-4 text-xl"><img src={logo} alt="" className="size-8 rounded-md" />Any2EXE</strong>
        {nav.map(([name, Icon]) => (
          <button key={name} onClick={() => setView(name)} aria-current={view === name ? 'page' : undefined}
            className="flex items-center gap-3 rounded px-3 py-2 text-left hover:bg-line aria-[current]:bg-line aria-[current]:font-semibold">
            <Icon size={17} />{name}
          </button>
        ))}
        <small className="mt-auto px-3 text-mute">{version && `Version ${version}`}</small>
      </nav>
      <main className="overflow-auto p-12">
        <h1 className="max-w-xl text-4xl font-light leading-tight">{view === 'Home' ? 'From Project ZIP to Windows Application.' : view}</h1>
        {view === 'Home' && <>
          <button onClick={() => setView('New Conversion')} className="mt-8 rounded-sm bg-tape px-6 py-3 font-semibold text-black">Convert Project to EXE</button>
          <p className="mt-3 text-mute">Static HTML, CSS and JavaScript projects can be built into installers.</p>
          <ol aria-label="Planned conversion steps" className="mt-14 flex max-w-3xl border-y-4 border-dashed border-line py-5">
            {stages.map((s) => <li key={s} className="flex-1 border-l border-line pl-3">{s}</li>)}
          </ol>
        </>}
        <div hidden={view !== 'New Conversion'}><Import /></div>
        {view === 'Build History' && <p className="mt-6 text-mute">No builds yet.</p>}
        {view === 'Settings' && (
          <label className="mt-8 flex items-center gap-4">Theme
            <select value={theme} onChange={(e) => setTheme(e.target.value)} className="rounded border border-line bg-side p-2">
              <option value="dark">Dark</option><option value="light">Light</option>
            </select>
          </label>
        )}
        {view === 'About' && <p className="mt-6 max-w-prose text-mute">Any2EXE turns web project ZIPs into Windows installers, on your own computer.</p>}
      </main>
    </div>
  );
}
createRoot(document.getElementById('root')!).render(<App />);
