// Quick action bar — one-click lighting, 3D relief/extrusion, material presets, background, logo import and more
import { useRef, useState, type ReactNode } from 'react';
import { Aperture, Boxes, Package, ChevronDown, Dock, Flame, ImagePlus, Layers3, Lightbulb, Moon, Palette, Plus, Snowflake, Sparkles, Sun, SunDim, Upload, Wand2, X, Zap } from 'lucide-react';
import { useStore } from '@/lib/store';
import { primitiveRadius } from '@/lib/geometry';
import { layoutText } from '@/lib/fonts';

const PRODUCT_MID: Record<string, number> = { jar: 0.41, bottle: 0.86, cup: 0.56, can: 0.56, tube: 0.8, carton: 0.7, pill: 0.31, podium: 0.17 };
import { MATERIALS, TEMPLATES } from '@/lib/presets';
import { importLogoFile, readFileAsDataURL } from '@/lib/actions';
import type { Layer } from '@/lib/types';
import { cn } from '@/utils/cn';

type GeoPatch = Partial<Layer['geo']>;

function QB({ icon, label, title, onClick, active }: { icon: ReactNode; label: string; title: string; onClick: () => void; active?: boolean }) {
  return (
    <button title={title} onClick={onClick} className={cn('flex items-center gap-1.5 px-2 h-7 rounded-md border text-[10.5px] font-medium whitespace-nowrap transition-all',
      active ? 'bg-accent text-onaccent border-accent shadow-[0_0_10px_var(--glow)]' : 'bg-panel/85 backdrop-blur border-line text-fg/85 hover:text-accent hover:border-accent')}>
      {icon}{label}
    </button>
  );
}

const LIGHTS: { id: string; label: string; icon: ReactNode; apply: (s: ReturnType<typeof useStore.getState>) => void }[] = [
  { id: 'day', label: 'Studio', icon: <Sun size={13} />, apply: (s) => s.updateScene({ lightsOn: true, ambient: 0.5, exposure: 1.05, tone: 'neutral', lights: { key: { on: true, intensity: 3, color: '#ffffff', pos: [-6, 8, 10] }, fill: { on: true, intensity: 1.5, color: '#ffffff', pos: [8, 2, 8] }, rim: { on: true, intensity: 2, color: '#ffffff', pos: [7, 6, -6] }, back: { on: true, intensity: 1.4, color: '#ffffff', pos: [-8, 5, -8] }, top: { on: true, intensity: 1.2, color: '#ffffff', pos: [0, 14, 3] }, bounce: { on: true, intensity: 0.7, color: '#ffffff', pos: [0, -6, 7] } } }, 'qlight') },
  { id: 'luxury', label: 'Luxury', icon: <Sparkles size={13} />, apply: (s) => s.updateScene({ lightsOn: true, ambient: 0.15, exposure: 1.05, tone: 'neutral', env: 'luxury', lights: { key: { on: true, intensity: 3.4, color: '#fff0d2', pos: [-6, 8, 10] }, fill: { on: true, intensity: 0.9, color: '#ffe6b0', pos: [8, 2, 8] }, rim: { on: true, intensity: 3, color: '#ffd58a', pos: [7, 6, -6] }, back: { on: true, intensity: 1.6, color: '#ffffff', pos: [-8, 5, -8] }, top: { on: false, intensity: 1.2, color: '#ffffff', pos: [0, 14, 3] }, bounce: { on: false, intensity: 0.8, color: '#ffd9a0', pos: [0, -6, 7] } } }, 'qlight') },
  { id: 'dramatic', label: 'Dramatic', icon: <SunDim size={13} />, apply: (s) => s.updateScene({ lightsOn: true, ambient: 0.05, exposure: 0.95, tone: 'aces', env: 'dark', lights: { key: { on: true, intensity: 5, color: '#ffffff', pos: [-7, 9, 8] }, fill: { on: false, intensity: 0.4, color: '#9fb4cf', pos: [8, 2, 8] }, rim: { on: true, intensity: 4.5, color: '#cfe0ff', pos: [7, 6, -6] }, back: { on: true, intensity: 2, color: '#ffffff', pos: [-8, 5, -8] }, top: { on: false, intensity: 1, color: '#ffffff', pos: [0, 14, 3] }, bounce: { on: false, intensity: 0.5, color: '#ffffff', pos: [0, -6, 7] } } }, 'qlight') },
  { id: 'neon', label: 'Neon', icon: <Zap size={13} />, apply: (s) => s.updateScene({ lightsOn: true, ambient: 0.1, exposure: 1, tone: 'neutral', env: 'neon', lights: { key: { on: true, intensity: 1.5, color: '#b78bff', pos: [-6, 8, 10] }, fill: { on: true, intensity: 0.6, color: '#22d3ff', pos: [8, 2, 8] }, rim: { on: true, intensity: 3.6, color: '#22d3ff', pos: [7, 6, -6] }, back: { on: true, intensity: 2.8, color: '#ff2bd6', pos: [-8, 5, -8] }, top: { on: false, intensity: 1, color: '#8b5cff', pos: [0, 14, 3] }, bounce: { on: true, intensity: 1, color: '#ff2bd6', pos: [0, -6, 7] } }, fx: { neon: { on: true, strength: 0.55, radius: 0.85, threshold: 0.88 }, bloom: { on: true, strength: 0.45, radius: 0.58, threshold: 0.8 } } }, 'qlight') },
  { id: 'warm', label: 'Warm', icon: <Flame size={13} />, apply: (s) => s.updateScene({ lightsOn: true, ambient: 0.18, exposure: 1.05, env: 'warm', lights: { key: { on: true, intensity: 3.4, color: '#ffe2c2', pos: [-6, 8, 10] }, fill: { on: true, intensity: 1, color: '#ffb37a', pos: [8, 2, 8] }, rim: { on: true, intensity: 3, color: '#ff9d5c', pos: [7, 6, -6] }, back: { on: true, intensity: 1.6, color: '#ffd0a0', pos: [-8, 5, -8] }, top: { on: false, intensity: 1, color: '#fff0d8', pos: [0, 14, 3] }, bounce: { on: true, intensity: 1, color: '#ff7a3c', pos: [0, -6, 7] } } }, 'qlight') },
  { id: 'cool', label: 'Ice', icon: <Snowflake size={13} />, apply: (s) => s.updateScene({ lightsOn: true, ambient: 0.2, exposure: 1, env: 'cool', lights: { key: { on: true, intensity: 3.4, color: '#f0f6ff', pos: [-6, 8, 10] }, fill: { on: true, intensity: 1.3, color: '#bcd6ff', pos: [8, 2, 8] }, rim: { on: true, intensity: 3, color: '#9fd8ff', pos: [7, 6, -6] }, back: { on: true, intensity: 2, color: '#d8f0ff', pos: [-8, 5, -8] }, top: { on: true, intensity: 1, color: '#ffffff', pos: [0, 14, 3] }, bounce: { on: false, intensity: 0.7, color: '#cfeaff', pos: [0, -6, 7] } } }, 'qlight') },
  { id: 'night', label: 'Night', icon: <Moon size={13} />, apply: (s) => s.updateScene({ lightsOn: true, ambient: 0.06, exposure: 0.9, tone: 'agx', env: 'dark', lights: { key: { on: true, intensity: 2.2, color: '#9fb4ff', pos: [-6, 9, 10] }, fill: { on: false, intensity: 0.4, color: '#5a6cff', pos: [8, 2, 8] }, rim: { on: true, intensity: 3.4, color: '#7f9cff', pos: [7, 6, -6] }, back: { on: true, intensity: 2, color: '#4f5dff', pos: [-8, 5, -8] }, top: { on: false, intensity: 0.8, color: '#8fa0ff', pos: [0, 14, 3] }, bounce: { on: false, intensity: 0.5, color: '#4f5dff', pos: [0, -6, 7] } } }, 'qlight') },
];

function LightingMenu({ onClose }: { onClose: () => void }) {
  const s = useStore();
  const sc = s.project.scene;
  return (
    <div className="absolute bottom-full left-0 mb-1.5 w-[278px] bg-panel/97 backdrop-blur border border-line rounded-xl shadow-2xl p-2.5 z-50 fade-up">
      <MenuHead title="Quick lighting" onClose={onClose} />
      <div className="grid grid-cols-2 gap-1.5 mb-2">
        {LIGHTS.map((l) => <button key={l.id} onClick={() => { l.apply(useStore.getState()); }} className="flex items-center gap-2 px-2 py-1.5 rounded-lg border border-line bg-panel2 hover:border-accent hover:text-accent text-[11px] font-medium">{l.icon}{l.label}</button>)}
      </div>
      <div className="grid grid-cols-2 gap-1.5">
        <button onClick={() => s.updateScene({ lightsOn: !sc.lightsOn })} className={cn('px-2 py-1.5 rounded-lg border text-[10.5px]', sc.lightsOn ? 'border-accent text-accent' : 'border-line text-dim')}>{sc.lightsOn ? '● Lights ON' : '○ Lights OFF'}</button>
        <button onClick={() => s.updateScene({ shadow: { on: !sc.shadow.on } })} className={cn('px-2 py-1.5 rounded-lg border text-[10.5px]', sc.shadow.on ? 'border-accent text-accent' : 'border-line text-dim')}>{sc.shadow.on ? '● Shadows ON' : '○ Shadows OFF'}</button>
        <button onClick={() => s.updateScene({ fx: { bloom: { on: !sc.fx.bloom.on } } })} className={cn('px-2 py-1.5 rounded-lg border text-[10.5px]', sc.fx.bloom.on ? 'border-accent text-accent' : 'border-line text-dim')}>Bloom {sc.fx.bloom.on ? 'ON' : 'OFF'}</button>
        <button onClick={() => s.updateScene({ fx: { ao: { on: !sc.fx.ao.on } } })} className={cn('px-2 py-1.5 rounded-lg border text-[10.5px]', sc.fx.ao.on ? 'border-accent text-accent' : 'border-line text-dim')}>AO {sc.fx.ao.on ? 'ON' : 'OFF'}</button>
        <button onClick={() => s.updateScene({ fx: { sweep: { on: !sc.fx.sweep.on } } })} className={cn('px-2 py-1.5 rounded-lg border text-[10.5px]', sc.fx.sweep.on ? 'border-accent text-accent' : 'border-line text-dim')}>Shine sweep {sc.fx.sweep.on ? 'ON' : 'OFF'}</button>
        <button onClick={() => s.updateScene({ fx: { lensGlow: { on: !sc.fx.lensGlow.on } } })} className={cn('px-2 py-1.5 rounded-lg border text-[10.5px]', sc.fx.lensGlow.on ? 'border-accent text-accent' : 'border-line text-dim')}>Lens glow {sc.fx.lensGlow.on ? 'ON' : 'OFF'}</button>
      </div>
    </div>
  );
}

const GEOS: { id: string; label: string; icon: ReactNode; patch: GeoPatch }[] = [
  { id: 'extrude', label: 'Raise depth', icon: <Dock size={13} />, patch: { depth: 0.95, bevelDepth: 0.1, bevelSize: 0.07 } },
  { id: 'thin', label: 'Thin', icon: <Dock size={13} className="rotate-90" />, patch: { depth: 0.18, bevelDepth: 0.04, bevelSize: 0.03 } },
  { id: 'inflate', label: 'Inflate', icon: <Aperture size={13} />, patch: { inflate: 1.1, smooth: 90, bevelDepth: 0.16, bevelSize: 0.11, bevelSegments: 10 } },
  { id: 'chamfer', label: 'Chamfer', icon: <Boxes size={13} />, patch: { edgeStyle: 'chamfer', bevelSegments: 2, smooth: 30, depth: 0.6, bevelDepth: 0.08, bevelSize: 0.06, inflate: 0 } },
  { id: 'faceted', label: 'Faceted gem', icon: <Sparkles size={13} />, patch: { smooth: 12, bevelSegments: 2, bevelDepth: 0.09, bevelSize: 0.07, inflate: 0 } },
  { id: 'relief', label: 'Rock / relief', icon: <Boxes size={13} />, patch: { relief: 1, reliefScale: 1.5, smooth: 28 } },
  { id: 'casing', label: 'Glass casing', icon: <Layers3 size={13} />, patch: { casing: true, casingThickness: 0.035, casingOpacity: 0.3, casingColor: '#bfe9ff' } },
  { id: 'taper', label: '3D taper', icon: <Dock size={13} />, patch: { taper: 0.45, depth: 0.8 } },
  { id: 'lean', label: 'Long shadow', icon: <Dock size={13} />, patch: { leanX: 0.5, leanY: -0.35, depth: 0.9, edgeStyle: 'sharp' } },
  { id: 'wrap', label: 'Wrap 360° label', icon: <Dock size={13} />, patch: { wrap: 1, depth: 0.28, bevelDepth: 0.05, bevelSize: 0.04 } },
  { id: 'reset', label: 'Reset 3D', icon: <X size={13} />, patch: { depth: 0.5, bevelDepth: 0.09, bevelSize: 0.06, bevelSegments: 8, smooth: 50, inflate: 0, edgeStyle: 'round', relief: 0, taper: 0, leanX: 0, leanY: 0, casing: false, wrap: 0 } },
];

function ReliefMenu({ onClose }: { onClose: () => void }) {
  const s = useStore();
  const t = s.targetLayer();
  const set = (p: GeoPatch) => { if (!t) { s.notify('Select a text or logo layer first', 'err'); return; } s.updateLayer(t.id, { geo: p }, 'qgeo'); };
  const setDef = (p: Layer['deform']) => { if (!t) { s.notify('Select a text or logo layer first', 'err'); return; } s.updateLayer(t.id, { deform: p }, 'qdeform'); };
  const d = t?.deform ?? { bend: 0, skew: 0, wave: 0, waveFreq: 1.2, twist: 0, flag: 0, bulge: 0, perspective: 0 };
  return (
    <div className="absolute bottom-full left-0 mb-1.5 w-[300px] bg-panel/97 backdrop-blur border border-line rounded-xl shadow-2xl p-2.5 z-50 fade-up">
      <MenuHead title={`Quick 3D · ${t?.name ?? 'no layer'}`} onClose={onClose} />
      <div className="grid grid-cols-3 gap-1.5 mb-2">
        {GEOS.map((g) => <button key={g.id} onClick={() => set(g.patch)} className="flex flex-col items-center gap-1 py-1.5 rounded-lg border border-line bg-panel2 hover:border-accent hover:text-accent text-[10px] font-medium">{g.icon}{g.label}</button>)}
      </div>
      <div className="text-[9.5px] text-dim uppercase tracking-wide mb-1">Deform one-click</div>
      <div className="flex flex-wrap gap-1">
        {([['Arc', { ...d, bend: d.bend ? 0 : 28 }], ['Italic', { ...d, skew: d.skew ? 0 : -12 }], ['Wave', { ...d, wave: d.wave ? 0 : 0.35 }], ['Twist', { ...d, twist: d.twist ? 0 : 35 }], ['Flag', { ...d, flag: d.flag ? 0 : 0.4 }], ['Bulge', { ...d, bulge: d.bulge ? 0 : 0.45 }], ['Perspective', { ...d, perspective: d.perspective ? 0 : 0.22 }], ['Reset', { bend: 0, skew: 0, wave: 0, waveFreq: 1.2, twist: 0, flag: 0, bulge: 0, perspective: 0 }]] as [string, Layer['deform']][]).map(([n, p]) => (
          <button key={n} onClick={() => setDef(p)} className="px-2 py-1 rounded border border-line bg-panel2 text-[10px] hover:border-accent hover:text-accent">{n}</button>
        ))}
      </div>
    </div>
  );
}

const MATS: { id: string; label: string; icon: ReactNode }[] = [
  { id: 'polished-gold', label: 'Gold', icon: <Palette size={13} /> },
  { id: 'brushed', label: 'Chrome', icon: <Palette size={13} /> },
  { id: 'carbon', label: 'Carbon', icon: <Palette size={13} /> },
  { id: 'crackle', label: 'Ceramic', icon: <Palette size={13} /> },
  { id: 'wood', label: 'Wood', icon: <Palette size={13} /> },
  { id: 'leather', label: 'Leather', icon: <Palette size={13} /> },
  { id: 'glitter', label: 'Glitter', icon: <Palette size={13} /> },
  { id: 'islamic', label: 'Islamic', icon: <Palette size={13} /> },
];

function MaterialMenu({ onClose }: { onClose: () => void }) {
  const s = useStore();
  const t = s.targetLayer();
  const [name, setName] = useState('');
  const apply = (id: string) => { const m = MATERIALS.find((x) => x.id === id) ?? s.userMaterials.find((x) => x.id === id); if (m) s.applyMaterial(m); };
  const save = () => {
    const n = name.trim(); if (!n) { s.notify('Type a name for your material', 'err'); return; }
    s.saveUserMaterial(n); setName('');
  };
  const imgIn = useRef<HTMLInputElement>(null);
  const fromImage = async (f: File | undefined) => {
    if (!f) return;
    if (!f.type.startsWith('image/')) { s.notify('Choose an image file (PNG / JPG / WebP)', 'err'); return; }
    s.saveUserMaterialImage(name.trim() || f.name.replace(/\.[^.]+$/, '') || 'Image material', await readFileAsDataURL(f));
    setName('');
  };
  return (
    <div className="absolute bottom-full left-0 mb-1.5 w-[300px] bg-panel/97 backdrop-blur border border-line rounded-xl shadow-2xl p-2.5 z-50 fade-up">
      <MenuHead title={`Add material · ${t?.name ?? 'no layer'}`} onClose={onClose} />
      <div className="grid grid-cols-4 gap-1.5 mb-2">
        {MATS.map((m) => <button key={m.id} onClick={() => apply(m.id)} className="flex flex-col items-center gap-1 py-1.5 rounded-lg border border-line bg-panel2 hover:border-accent hover:text-accent text-[10px]">{m.icon}{m.label}</button>)}
      </div>
      {!!s.userMaterials.length && (
        <>
          <div className="text-[9.5px] text-dim uppercase tracking-wide mb-1">My materials</div>
          <div className="flex flex-wrap gap-1 mb-2">
            {s.userMaterials.map((m) => (
              <span key={m.id} className="flex items-center rounded border border-line bg-panel2 overflow-hidden">
                <button onClick={() => apply(m.id)} className="px-2 py-1 text-[10px] hover:text-accent">{m.name}</button>
                <button onClick={() => s.deleteUserMaterial(m.id)} className="px-1 text-dim hover:text-red-400"><X size={10} /></button>
              </span>
            ))}
          </div>
        </>
      )}
      <div className="text-[9.5px] text-dim uppercase tracking-wide mb-1">Save current material (from selected layer)</div>
      <div className="flex gap-1.5">
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. My Gold" className="flex-1 min-w-0 bg-panel2 border border-line rounded px-2 py-1 text-[11px] outline-none focus:border-accent" />
        <button onClick={save} className="px-2.5 py-1 rounded bg-accent text-onaccent text-[10.5px] font-semibold flex items-center gap-1"><Plus size={11} />Add</button>
      </div>
      <input ref={imgIn} type="file" accept="image/*" className="hidden" onChange={(e) => { void fromImage(e.target.files?.[0]); e.target.value = ''; }} />
      <button onClick={() => imgIn.current?.click()} className="w-full mt-1.5 py-1.5 rounded-md border border-dashed border-accent/60 text-[10.5px] text-accent hover:bg-accent/10 flex items-center justify-center gap-1.5"><Upload size={11} />Add material from image (photo / pattern → surface)</button>
      <div className="text-[9.5px] text-dim mt-1.5">All 50 built-in materials are in the left <b className="text-fg">Materials</b> tab.</div>
    </div>
  );
}

function MenuHead({ title, onClose }: { title: string; onClose: () => void }) {
  return <div className="flex items-center justify-between mb-2"><span className="text-[11px] font-semibold text-accent uppercase tracking-wide">{title}</span><button onClick={onClose} className="text-dim hover:text-fg"><X size={13} /></button></div>;
}

function BgMenu({ onClose }: { onClose: () => void }) {
  const s = useStore(); const bg = s.project.scene.bg; const file = useRef<HTMLInputElement>(null);
  const u = s.updateScene;
  const quick = [
    ['#2a2218', '#050403'], ['#14264f', '#02040c'], ['#0f3a28', '#010603'], ['#3a0a0d', '#080102'],
    ['#ff9a56', '#3a1a5e'], ['#667eea', '#764ba2'], ['#ffd1dc', '#c7d2fe'], ['#ffffff', '#d6d9de'],
  ];
  const pats: { id: NonNullable<typeof bg.pattern>; n: string }[] = [
    { id: 'grid', n: 'Grid' }, { id: 'dots', n: 'Dots' }, { id: 'stripes', n: 'Stripes' }, { id: 'rays', n: 'Rays' }, { id: 'waves', n: 'Waves' },
    { id: 'rings', n: 'Rings' }, { id: 'diamonds', n: 'Diamond' }, { id: 'hex', n: 'Hex' }, { id: 'stars', n: 'Stars' }, { id: 'bokeh', n: 'Bokeh' }, { id: 'noise', n: 'Grain' }, { id: 'none', n: 'None' },
  ];
  return (
    <div className="absolute bottom-full left-0 mb-1.5 w-[300px] bg-panel/97 backdrop-blur border border-line rounded-xl shadow-2xl p-2.5 z-50 fade-up">
      <MenuHead title="Quick background" onClose={onClose} />
      <div className="text-[9.5px] text-dim uppercase tracking-wide mb-1">Gradient / colour</div>
      <div className="grid grid-cols-8 gap-1 mb-2">
        {quick.map(([a, b]) => <button key={a + b} title={`${a} → ${b}`} onClick={() => u({ bg: { type: 'gradient', color: a, color2: b, angle: 90, stops: undefined }, bgVisible: true }, 'qbg')} className="h-6 rounded border border-line hover:border-accent" style={{ background: `linear-gradient(135deg,${a},${b})` }} />)}
      </div>
      <div className="flex gap-1.5 mb-2">
        <button onClick={() => u({ bg: { type: 'radial', stops: undefined }, bgVisible: true }, 'qbg')} className="flex-1 py-1 rounded border border-line bg-panel2 text-[10px] hover:border-accent hover:text-accent">Radial</button>
        <button onClick={() => u({ bg: { type: 'transparent' }, bgVisible: false }, 'qbg')} className="flex-1 py-1 rounded border border-line bg-panel2 text-[10px] hover:border-accent hover:text-accent">Remove BG</button>
        <button onClick={() => u({ bgVisible: !s.project.scene.bgVisible }, 'qbg')} className="flex-1 py-1 rounded border border-line bg-panel2 text-[10px] hover:border-accent hover:text-accent">BG {s.project.scene.bgVisible ? 'ON' : 'OFF'}</button>
      </div>
      <input ref={file} type="file" accept="image/*" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (f) u({ bg: { type: 'image', image: await readFileAsDataURL(f) }, bgVisible: true }); e.target.value = ''; }} />
      <button onClick={() => file.current?.click()} className="w-full flex items-center justify-center gap-1.5 py-1.5 mb-2 rounded-lg border border-line bg-panel2 text-[10.5px] hover:border-accent hover:text-accent"><Upload size={12} />Upload background image</button>
      <div className="text-[9.5px] text-dim uppercase tracking-wide mb-1">Pattern overlay</div>
      <div className="flex flex-wrap gap-1">
        {pats.map((p) => <button key={p.id} onClick={() => u({ bg: { pattern: p.id } }, 'qbg')} className={cn('px-2 py-1 rounded border text-[10px]', (bg.pattern ?? 'none') === p.id ? 'border-accent text-accent' : 'border-line bg-panel2 hover:border-accent')}>{p.n}</button>)}
      </div>
      <div className="text-[9.5px] text-dim mt-1.5">Backgrounds, patterns & 4-stop gradients: Scene tab on the right.</div>
    </div>
  );
}

export function QuickBar() {
  const s = useStore();
  const [open, setOpen] = useState<'none' | 'light' | 'geo' | 'mat' | 'bg'>('none');
  const logoFile = useRef<HTMLInputElement>(null);
  const t = s.targetLayer();
  const toggle = (k: 'light' | 'geo' | 'mat' | 'bg') => setOpen(open === k ? 'none' : k);
  const addLogo = async (f: File) => { try { await importLogoFile(f); } catch (e) { s.notify('Logo import failed: ' + String((e as Error).message ?? e), 'err'); } };
  const productMockup = () => {
    const PRODS = ['jar', 'bottle', 'can', 'cup', 'tube', 'carton'] as const;
    const kind = PRODS[Math.floor(Math.random() * PRODS.length)];
    const txt0 = s.targetLayer();
    const txt = txt0 && txt0.kind === 'text' ? txt0 : s.project.layers.find((l) => l.kind === 'text');
    s.addLayer('object', {
      objectType: kind, pos: [0, 0, 0], rot: [0, 0, 0], scale: [1, 1, 1],
      mat: { faceColor: '#f4f5f7', sideColor: '#d6d9de', rimColor: '#ffffff', metalness: 0.05, roughness: 0.3, clearcoat: 0.55, texture: 'none', gradientOn: false, pbr: null } as never,
    });
    let st = useStore.getState(); const obj = st.project.layers.at(-1)!;
    if (!txt) { st.notify('Product added — select a text layer to use as its label', 'ok'); return; }
    const label = txt.text.text.replace(/\n/g, ' ');
    const size0 = txt.text.size;
    // measure the REAL glyph width (falls back to a character-count estimate if the font is still loading)
    let W = 0;
    try { const lt = layoutText({ ...txt.text, text: label }); if (lt.shapes.length) W = lt.width; } catch { W = 0; }
    if (!(W > 0.05)) W = Math.max(0.5, label.length * size0 * 0.52);
    const BOX: Record<string, { w: number; d: number; mid: number }> = { carton: { w: 1.1, d: 0.7, mid: 0.7 }, pill: { w: 1.5, d: 0.36, mid: 0.31 } };
    const box = BOX[kind];
    let k = 1, size = size0, y = 0, z = 0, wrap = 1;
    if (box) {
      // flat-faced packaging: the label sits on the front face (no cylindrical wrap)
      wrap = 0;
      k = Math.max(1, Math.min(1.9, W / (box.w * 0.95)));
      size = Math.max(size0 * 0.42, Math.min(size0 * 1.35, size0 * (box.w * 0.97 * k) / W));
      y = box.mid * k; z = (box.d / 2) * k + 0.07;
    } else {
      const R0 = primitiveRadius(kind);
      const mid = PRODUCT_MID[kind] ?? 0.5;
      // 1) pick how much to enlarge the product so the label fits nicely
      const circ0 = Math.PI * 2 * R0;
      k = Math.max(1, Math.min(2.4, W / (circ0 * 0.95)));
      // 2) then scale the type so its width equals one full turn of the product wall — the label wraps tightly with no gap
      // 3) leave a ~3.5% margin so the label sits just proud of the wall (embossed look) instead of sinking into it
      const circ = circ0 * k * 1.035;
      size = Math.max(size0 * 0.42, Math.min(size0 * 1.35, size0 * circ / W));
      y = mid * k;
    }
    st.updateLayer(obj.id, { scale: [k, k, k] }, 'mock');
    st = useStore.getState();
    st.updateLayer(txt.id, {
      pos: [0, y, z],
      geo: { wrap, depth: 0.12, bevelDepth: 0.028, bevelSize: 0.022, bevelSegments: 5 },
      deform: { bend: 0, wave: 0, twist: 0, flag: 0, bulge: 0, perspective: 0, skew: 0 },
      text: { text: label, size },
    }, 'mock');
    st.select(txt.id);
    st.notify(`Product mockup: ${kind} + label — drag the orbit to see it from the side`, 'ok');
  };
  const rand = () => {
    const tpl = TEMPLATES[Math.floor(Math.random() * TEMPLATES.length)];
    s.applyStyle(tpl, true);
  };
  return (
    <div className="absolute bottom-3 left-3 z-30 flex items-end gap-1.5 max-w-[calc(100%-24px)]">
      <div className="flex flex-wrap items-center gap-1.5 bg-panel/70 backdrop-blur rounded-xl p-1.5 border border-line shadow-xl">
        <span className="pl-1 pr-0.5 text-[9px] uppercase tracking-widest text-accent font-semibold shrink-0">Quick</span>
        <div className="relative"><QB icon={<Lightbulb size={13} />} label="Lighting" title="Quick lighting presets" active={open === 'light'} onClick={() => toggle('light')} />{open === 'light' && <LightingMenu onClose={() => setOpen('none')} />}</div>
        <div className="relative"><QB icon={<Boxes size={13} />} label="3D Relief" title="Quick extrusion, bevel, inflate, deform" active={open === 'geo'} onClick={() => toggle('geo')} />{open === 'geo' && <ReliefMenu onClose={() => setOpen('none')} />}</div>
        <div className="relative"><QB icon={<Palette size={13} />} label="Material" title="Add / apply / save a material" active={open === 'mat'} onClick={() => toggle('mat')} />{open === 'mat' && <MaterialMenu onClose={() => setOpen('none')} />}</div>
        <div className="relative"><QB icon={<ImagePlus size={13} />} label="Background" title="Quick backgrounds & patterns" active={open === 'bg'} onClick={() => toggle('bg')} />{open === 'bg' && <BgMenu onClose={() => setOpen('none')} />}</div>
        <span className="w-px h-5 bg-line shrink-0" />
        <input ref={logoFile} type="file" accept="image/png,image/webp,image/svg+xml,image/gif,image/jpeg" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (f) await addLogo(f); e.target.value = ''; }} />
        <QB icon={<Plus size={13} />} label="Add Logo (transparent → 3D)" title="Import a transparent PNG/SVG logo as an editable 3D object" onClick={() => logoFile.current?.click()} />
        <QB icon={<Package size={13} />} label="Product mockup" title="Add a product (jar / bottle / can / cup) and wrap the selected text around it as its label" onClick={productMockup} />
        <QB icon={<Wand2 size={13} />} label="Surprise" title="Apply a random template + scene" onClick={rand} />
        {t && <span className="hidden xl:flex items-center gap-1 px-1.5 text-[9.5px] text-dim shrink-0"><ChevronDown size={10} className="-rotate-90" />target: <b className="text-fg/80 font-medium truncate max-w-[90px]">{t.name}</b></span>}
      </div>
    </div>
  );
}
