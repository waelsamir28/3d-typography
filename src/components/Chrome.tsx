import { useEffect, useRef, useState } from 'react';
import { Box, ChevronDown, Download, FilePlus2, FolderOpen, ImagePlus, Layers, Maximize2, Minimize2, Palette, Plus, Puzzle, Redo2, Save, ShieldCheck, ShieldAlert, Sparkles, Type, Undo2, Upload, Wand2, Lightbulb, Shapes, Star } from 'lucide-react';
import { useStore, THEMES, type ThemeId } from '@/lib/store';
import { Btn, Credits } from './ui';
import { cn } from '@/utils/cn';
import { importLogoFile, newProject, saveToLibrary } from '@/lib/actions';
import { APP_NAME, APP_VERSION, isFullAccess } from '@/lib/license';
import type { LayerKind } from '@/lib/types';
import logoUrl from '@/assets/logo.png';

export function TopBar({ onAI }: { onAI: () => void }) {
  const s = useStore();
  const [fs, setFs] = useState(!!document.fullscreenElement);
  const [menu, setMenu] = useState<'none' | 'add' | 'theme'>('none');
  const ref = useRef<HTMLDivElement>(null);
  const logoFile = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const f = () => setFs(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', f);
    const c = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setMenu('none'); };
    window.addEventListener('mousedown', c);
    return () => { document.removeEventListener('fullscreenchange', f); window.removeEventListener('mousedown', c); };
  }, []);
  const toggleFs = () => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => s.notify('Fullscreen is not available here', 'err')); };
  const theme = THEMES.find((t) => t.id === s.theme)!;
  const lic = s.license.state; const full = isFullAccess(lic);
  const add = (k: LayerKind) => { s.addLayer(k); setMenu('none'); };

  return (
    <header ref={ref} className="h-11 shrink-0 flex items-center gap-1 px-2 bg-panel border-b border-line relative z-30">
      <div className="flex items-center gap-2 pr-3 mr-1 border-r border-line">
        <img src={logoUrl} alt="ALGAMMAL 3D" draggable={false} className="w-8 h-8 object-contain drop-shadow-[0_0_8px_var(--glow)]" />
        <div className="leading-tight hidden xl:block"><div className="text-[11px] font-bold tracking-wider text-accent">ALGAMMAL 3D DESIGN</div><div className="text-[9px] text-dim tracking-[.25em]">STUDIO · v{APP_VERSION}</div></div>
      </div>
      <Btn title="New project" onClick={() => newProject()}><FilePlus2 size={15} /></Btn>
      <Btn title="Projects / Open / Backups" onClick={() => s.setModal('projects')}><FolderOpen size={15} /></Btn>
      <Btn title="Save to local library (Ctrl+S)" onClick={() => saveToLibrary()}><Save size={15} />{!s.saved && <span className="w-1.5 h-1.5 rounded-full bg-accent" />}</Btn>
      <span className="w-px h-5 bg-line mx-1" />
      <Btn title="Undo (Ctrl+Z)" onClick={s.undo} disabled={!s.past.length}><Undo2 size={15} /></Btn>
      <Btn title="Redo (Ctrl+Y)" onClick={s.redo} disabled={!s.future.length}><Redo2 size={15} /></Btn>
      <span className="w-px h-5 bg-line mx-1" />
      <div className="relative">
        <Btn variant="outline" onClick={() => setMenu(menu === 'add' ? 'none' : 'add')}><Plus size={14} />Add Layer<ChevronDown size={12} /></Btn>
        {menu === 'add' && (
          <div className="absolute top-full left-0 mt-1 w-44 bg-panel border border-line rounded-lg shadow-2xl p-1 z-50">
            {([['text', 'Text', Type], ['logo', 'Logo (image → 3D)', ImagePlus], ['object', '3D Object', Box], ['shape', 'Shape', Shapes], ['decoration', 'Decoration', Star], ['light', 'Light', Lightbulb]] as const).map(([k, n, I]) => (
              <button key={k} onClick={() => add(k)} className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded text-[12px] hover:bg-panel2 hover:text-accent text-left"><I size={14} />{n}</button>
            ))}
            <div className="h-px bg-line my-1" />
            <input ref={logoFile} type="file" accept="image/png,image/webp,image/svg+xml,image/gif,image/jpeg" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (f) { try { await importLogoFile(f); } catch (er) { useStore.getState().notify(String((er as Error).message ?? er), 'err'); } } e.target.value = ''; setMenu('none'); }} />
            <button onClick={() => logoFile.current?.click()} className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded text-[12px] hover:bg-panel2 hover:text-accent text-left text-accent"><Upload size={14} />Import logo with no background…</button>
          </div>
        )}
      </div>
      <input value={s.project.name} onChange={(e) => s.commit((p) => ({ ...p, name: e.target.value }), 'pname')} className="ml-3 w-44 bg-transparent border border-transparent hover:border-line focus:border-accent rounded px-2 py-1 text-[12px] text-fg outline-none" title="Project name" />
      <div className="flex-1" />

      <div className="relative flex items-center">
        <button onClick={s.nextTheme} title="Magic theme — switch to the next program theme"
          className="flex items-center gap-1.5 pl-2.5 pr-2 py-1.5 rounded-l-md text-[11.5px] font-semibold text-onaccent hover:brightness-110 transition" style={{ background: 'linear-gradient(135deg,var(--accent2),var(--accent))', boxShadow: '0 0 16px var(--glow)' }}>
          <Wand2 size={14} />Magic Theme <span className="opacity-70 font-normal hidden lg:inline">· {theme.num} {theme.name}</span>
        </button>
        <button onClick={() => setMenu(menu === 'theme' ? 'none' : 'theme')} title="Choose theme" className="px-1.5 py-1.5 rounded-r-md border-l border-black/20 text-onaccent hover:brightness-110" style={{ background: 'var(--accent)' }}><ChevronDown size={13} /></button>
        {menu === 'theme' && (
          <div className="absolute top-full right-0 mt-1 w-60 bg-panel border border-line rounded-lg shadow-2xl p-1.5 z-50">
            {THEMES.map((t) => (
              <button key={t.id} onClick={() => { s.setTheme(t.id as ThemeId); setMenu('none'); }} className={cn('w-full flex items-center gap-2 px-2 py-1.5 rounded text-[12px] hover:bg-panel2 text-left', s.theme === t.id && 'bg-panel2 text-accent')}>
                <span className="flex rounded overflow-hidden border border-line shrink-0">{t.sw.map((c) => <i key={c} className="w-3.5 h-5 block" style={{ background: c }} />)}</span>
                <span><span className="text-dim mr-1">{t.num}</span>{t.name}</span>
              </button>
            ))}
          </div>
        )}
      </div>
      <Btn title="Plugins — add materials, logos & effects from a file (إضافات)" onClick={() => s.setModal('plugins')}><Puzzle size={15} /></Btn>
      <Btn onClick={onAI} title="AI Style Assistant"><Sparkles size={15} />AI</Btn>
      <Btn variant="solid" onClick={() => s.setModal('export')}><Download size={14} />Export</Btn>
      <button onClick={() => s.setModal('activate')} title={s.license.message}
        className={cn('flex items-center gap-1.5 px-2 py-1.5 rounded-md border text-[11px] transition-colors', lic === 'valid' ? 'border-emerald-600/60 text-emerald-400 hover:bg-emerald-500/10' : full ? 'border-sky-600/60 text-sky-400 hover:bg-sky-500/10' : 'border-amber-600/60 text-amber-400 hover:bg-amber-500/10')}>
        {lic === 'valid' ? <ShieldCheck size={13} /> : <ShieldAlert size={13} />}
        <span dir="auto">{lic === 'trial' ? `تجريبي · ${s.license.trialDaysLeft} يوم · Trial` : 'تفعيل البرنامج – Activate'}</span>
      </button>
      <Btn title={fs ? 'Exit fullscreen' : 'Fullscreen'} onClick={toggleFs}>{fs ? <Minimize2 size={15} /> : <Maximize2 size={15} />}</Btn>
    </header>
  );
}

export function StatusBar() {
  const { project, selectedId, stats, license, saved, theme } = useStore();
  const sel = project.layers.find((l) => l.id === selectedId);
  const dot = (c: string) => <i className="inline-block w-1.5 h-1.5 rounded-full mr-1" style={{ background: c }} />;
  return (
    <footer className="shrink-0 bg-panel border-t border-line">
      <div className="h-6 flex items-center gap-4 px-3 text-[10.5px] text-dim">
        <span className="flex items-center gap-1"><Layers size={11} />{project.layers.length} layers</span>
        <span>Selected: <b className="text-fg font-medium">{sel?.name ?? (selectedId?.startsWith('sys:') ? selectedId.slice(4) : '—')}</b></span>
        <span>{stats.tris.toLocaleString()} tris</span>
        <span>{stats.draws} draws</span>
        <span>{stats.fps ? `${stats.fps} FPS` : 'idle (on-demand render)'}</span>
        <span>WebGL 2.0 · PBR</span>
        <span className="flex-1" />
        <span>{saved ? <>{dot('#22c55e')}Saved</> : <>{dot('var(--accent)')}Unsaved changes</>}</span>
        <span className="flex items-center gap-1"><Palette size={11} />{theme}</span>
        <span className={license.state === 'valid' ? 'text-emerald-400' : license.state === 'trial' ? 'text-sky-400' : 'text-amber-400'}>{license.state === 'valid' ? 'Licensed' : license.state === 'trial' ? `Trial · ${license.trialDaysLeft}d left` : 'Unlicensed'}</span>
        <span>{APP_NAME}</span>
      </div>
      <div className="border-t border-line/50 py-1"><Credits /></div>
    </footer>
  );
}
