import { useEffect, useRef, useState } from 'react';
import { Box, Camera, Eye, Grid3x3, Hand, MousePointer2, Move3d, RefreshCw, RotateCcw, Scan } from 'lucide-react';
import { engine } from '@/lib/bootstrap';
import { useStore } from '@/lib/store';
import { cn } from '@/utils/cn';

const VIEWS = [['front', 'Front'], ['left', 'Left'], ['right', 'Right'], ['back', 'Back'], ['top', 'Top'], ['iso', '3/4']] as const;

export function Viewport() {
  const host = useRef<HTMLDivElement>(null);
  const tools = useRef<HTMLDivElement>(null);
  const first = useRef(true);
  const [menu, setMenu] = useState(false); // camera-views menu: closed by default, auto-hides after any choice
  const { project, selectedId, tool, grid, autoRotate } = useStore();
  const st = useStore;

  useEffect(() => {
    const el = host.current!;
    engine.canvas.style.cssText = 'width:100%;height:100%;display:block;outline:none;touch-action:none';
    el.appendChild(engine.canvas);
    engine.events = {
      onSelect: (id) => st.getState().select(id),
      onMove: (id, pos) => st.getState().updateLayer(id, { pos }, 'move' + id),
      onStats: (s) => st.getState().setStats(s),
    };
    const ro = new ResizeObserver(() => { const r = el.getBoundingClientRect(); if (r.width > 10 && r.height > 10) engine.setSize(r.width, r.height); });
    ro.observe(el);
    const r = el.getBoundingClientRect(); engine.setSize(r.width, r.height);
    return () => { ro.disconnect(); el.removeChild(engine.canvas); };
  }, [st]);

  // close the views menu when clicking anywhere else (incl. the 3D canvas)
  useEffect(() => {
    const c = (e: MouseEvent) => { if (tools.current && !tools.current.contains(e.target as Node)) setMenu(false); };
    window.addEventListener('mousedown', c); return () => window.removeEventListener('mousedown', c);
  }, []);

  const raf = useRef(0); const latest = useRef(project); latest.current = project;
  useEffect(() => {
    if (first.current) { first.current = false; engine.setProject(project); engine.fit(); return; }
    if (raf.current) return; // coalesce rapid updates (typing / slider drags) to one rebuild per frame
    raf.current = requestAnimationFrame(() => { raf.current = 0; engine.setProject(latest.current); });
  }, [project]);
  useEffect(() => { engine.setSelected(selectedId); }, [selectedId, project]);
  useEffect(() => { engine.setTool(tool); }, [tool]);
  useEffect(() => { engine.setGrid(grid); }, [grid]);
  useEffect(() => { engine.setAutoRotate(autoRotate); }, [autoRotate]);

  const transparent = !project.scene.bgVisible || project.scene.bg.type === 'transparent';
  const sel = project.layers.find((l) => l.id === selectedId);
  const S = useStore.getState;
  const pick = (fn: () => void) => () => { fn(); setMenu(false); };

  return (
    <div className="relative flex-1 min-w-0 bg-[var(--stage)] overflow-hidden">
      <div ref={host} className={cn('absolute inset-0', transparent && 'checker')} />
      <div ref={tools} className="absolute left-3 top-3 flex flex-col gap-2 pointer-events-none">
        <div className="pointer-events-auto flex gap-0.5 bg-panel/90 backdrop-blur border border-line rounded-lg p-1 shadow-lg">
          <TBtn title="Orbit / select (drag to rotate, wheel to zoom, right-drag to pan)" active={tool === 'orbit'} onClick={pick(() => S().setTool('orbit'))}><MousePointer2 size={14} /></TBtn>
          <TBtn title="Move layer (drag the selected design in the viewport)" active={tool === 'move'} onClick={pick(() => S().setTool('move'))}><Hand size={14} /></TBtn>
          <span className="w-px bg-line mx-1" />
          <TBtn title="Camera views (Front / Side / Back / Top / 3-4 / Reset / Fit)" active={menu} onClick={() => setMenu(!menu)}><Camera size={14} /></TBtn>
          <TBtn title="Reset camera" onClick={pick(() => engine.fit())}><RotateCcw size={14} /></TBtn>
          <span className="w-px bg-line mx-1" />
          <TBtn title="Show / hide workspace grid" active={grid} onClick={pick(() => S().setGrid(!grid))}><Grid3x3 size={14} /></TBtn>
          <TBtn title="Turntable auto-rotate" active={autoRotate} onClick={pick(() => S().setAutoRotate(!autoRotate))}><RefreshCw size={14} /></TBtn>
          <TBtn title="Toggle transparent / scene background" active={transparent} onClick={pick(() => S().updateScene({ bgVisible: !project.scene.bgVisible }))}><Eye size={14} /></TBtn>
        </div>
        {menu && (
          <div className="pointer-events-auto flex flex-col gap-0.5 bg-panel/95 backdrop-blur border border-line rounded-lg p-1 shadow-xl w-[108px] fade-up">
            {VIEWS.map(([v, n]) => <button key={v} onClick={pick(() => engine.view(v))} className="text-[11px] px-2 py-1.5 rounded text-dim hover:text-accent hover:bg-panel2 text-left flex items-center gap-1.5"><Box size={11} />{n}</button>)}
            <button onClick={pick(() => engine.fit())} className="text-[11px] px-2 py-1.5 rounded text-dim hover:text-accent hover:bg-panel2 text-left flex items-center gap-1.5"><RotateCcw size={11} />Reset</button>
            <button onClick={pick(() => engine.fit(1.0))} className="text-[11px] px-2 py-1.5 rounded text-dim hover:text-accent hover:bg-panel2 text-left flex items-center gap-1.5"><Scan size={11} />Fit</button>
          </div>
        )}
      </div>
      <div className="absolute right-3 top-3 text-[10px] text-dim bg-panel/80 border border-line rounded px-2 py-1 pointer-events-none flex items-center gap-1.5"><Move3d size={11} />{tool === 'move' ? 'Move tool' : 'Orbit tool'} · {project.layers.length} layers</div>
      {sel?.kind === 'text' && (
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 w-[min(520px,70%)] bg-panel/92 backdrop-blur border border-line rounded-xl p-1.5 shadow-xl flex items-center gap-2">
          <span className="text-[10px] text-accent px-2 uppercase tracking-wide shrink-0">Text</span>
          <input dir="auto" value={sel.text.text.replace(/\n/g, ' ⏎ ')} onChange={(e) => S().updateLayer(sel.id, { text: { text: e.target.value.replace(/ ⏎ /g, '\n') } }, 'txt' + sel.id)}
            disabled={sel.locked} className="flex-1 bg-transparent outline-none text-[14px] text-fg min-w-0 placeholder:text-dim" placeholder="Type your title…" />
        </div>
      )}
    </div>
  );
}
function TBtn({ children, active, onClick, title }: { children: React.ReactNode; active?: boolean; onClick: () => void; title: string }) {
  return <button title={title} onClick={onClick} className={cn('w-7 h-7 flex items-center justify-center rounded-md transition-colors', active ? 'bg-accent text-onaccent' : 'text-dim hover:text-fg hover:bg-panel2')}>{children}</button>;
}
