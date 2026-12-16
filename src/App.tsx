import { useCallback, useEffect, useState } from 'react';
import { Splash } from './components/Splash';
import { TopBar, StatusBar } from './components/Chrome';
import { Viewport } from './components/Viewport';
import { QuickBar } from './components/QuickBar';
import { LeftPanel, type LeftTab } from './components/LeftPanel';
import { RightPanel } from './components/RightPanel';
import { Modals } from './components/Modals';
import { useStore } from './lib/store';
import { saveToLibrary } from './lib/actions';
import { saveBackup } from './lib/storage';
import { withCamera } from './lib/actions';

if (typeof window !== 'undefined' && location.search.includes('debug')) {
  import('./lib/bootstrap').then((b) => { import('./lib/fonts').then((F) => import('./lib/geometry').then((G) => Object.defineProperty(window, '__alg', { get: () => ({ store: useStore, engine: b.engine, F, G }) }))); });
}

export default function App() {
  const [booted, setBooted] = useState(false);
  const [tab, setTab] = useState<LeftTab>('templates');
  const toast = useStore((s) => s.toast);
  const theme = useStore((s) => s.theme);
  const license = useStore((s) => s.license);

  useEffect(() => { document.documentElement.dataset.theme = theme; }, [theme]);
  const done = useCallback(() => {
    setBooted(true); useStore.getState().setReady();
    if (useStore.getState().license.state === 'none') setTimeout(() => useStore.getState().setModal('activate'), 350);
  }, []);

  // keyboard shortcuts
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement; const typing = /INPUT|TEXTAREA|SELECT/.test(t.tagName) && (t as HTMLInputElement).type !== 'range';
      const st = useStore.getState();
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !typing) { e.preventDefault(); e.shiftKey ? st.redo() : st.undo(); }
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y' && !typing) { e.preventDefault(); st.redo(); }
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); saveToLibrary().catch((er) => st.notify(String(er), 'err')); }
      else if ((e.key === 'Delete') && !typing && st.selectedId && !st.selectedId.startsWith('sys:')) { const l = st.project.layers.find((x) => x.id === st.selectedId); if (l && !l.locked) st.removeLayer(l.id); }
    };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, []);

  // automatic encrypted backups
  useEffect(() => {
    if (!booted) return;
    const id = setInterval(() => { const st = useStore.getState(); if (!st.saved) saveBackup(withCamera(st.project)).catch(() => undefined); }, 45000);
    return () => clearInterval(id);
  }, [booted]);

  // global error safety net — never crash the app silently
  useEffect(() => {
    const onErr = (e: ErrorEvent) => { console.error(e.error ?? e.message); useStore.getState().notify('Recovered from an error: ' + (e.message || 'unknown'), 'err'); };
    const onRej = (e: PromiseRejectionEvent) => { console.error(e.reason); useStore.getState().notify('Recovered from an error: ' + String(e.reason?.message ?? e.reason), 'err'); };
    window.addEventListener('error', onErr); window.addEventListener('unhandledrejection', onRej);
    return () => { window.removeEventListener('error', onErr); window.removeEventListener('unhandledrejection', onRej); };
  }, []);

  return (
    <div className="h-full flex flex-col bg-app text-fg">
      {booted && (
        <>
          <TopBar onAI={() => setTab('ai')} />
          <div className="flex-1 flex min-h-0 relative">
            <LeftPanel tab={tab} setTab={setTab} />
            <div className="relative flex-1 min-w-0 flex">
              <Viewport />
              <QuickBar />
            </div>
            <RightPanel />
          </div>
          <StatusBar />
          <Modals />
          {toast && (
            <div key={toast.id} className={`fixed bottom-24 left-1/2 z-50 px-4 py-2 rounded-lg text-[12px] shadow-2xl border ${toast.kind === 'err' ? 'bg-red-950 border-red-800 text-red-200' : toast.kind === 'ok' ? 'bg-panel border-accent text-fg' : 'bg-panel border-line text-fg'}`} style={{ animation: 'toastIn .25s ease both', transform: 'translateX(-50%)' }}>{toast.text}</div>
          )}
        </>
      )}
      {!booted && <Splash onDone={done} />}
      {booted && license.state === 'none' && null}
    </div>
  );
}
