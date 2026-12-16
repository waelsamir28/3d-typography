import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AlignCenter, AlignLeft, AlignRight, Sparkles, Box, ChevronDown, ChevronUp, Copy, Eye, EyeOff, Image as ImageIcon, ImagePlus, Lightbulb, Lock, Mountain, Plus, Shapes, Sparkle, Star, Trash2, Type, Unlock, Upload, Sun, Layers as LayersIcon, Wand2 } from 'lucide-react';
import { useStore } from '@/lib/store';
import type { Layer, LayerKind, SceneSettings, TextureId } from '@/lib/types';
import { allFonts, findFont, nearestWeight } from '@/lib/fonts';
import { importFontFile, readFileAsDataURL } from '@/lib/actions';
import { logoStats } from '@/lib/logo';
import { autoTashkeel, isArabic, removeTashkeel, suggestArabic, type Suggest } from '@/lib/arabic';
import { ICONS, iconSvg } from '@/lib/icons';
import { PBR_LIST } from '@/lib/pbr';
import { ColorField, Section, Segmented, Select, Slider, Toggle, Btn, lbl } from './ui';
import { cn } from '@/utils/cn';

const KIND_ICON: Record<LayerKind, typeof Type> = { text: Type, object: Box, shape: Shapes, decoration: Star, light: Lightbulb, logo: ImagePlus };

export function RightPanel() {
  const selectedId = useStore((s) => s.selectedId);
  const [tab, setTab] = useState<'props' | 'light' | 'scene'>('props');
  useEffect(() => { if (selectedId === 'sys:lighting' || selectedId === 'sys:shadow') setTab('light'); else if (selectedId === 'sys:background') setTab('scene'); else if (selectedId) setTab('props'); }, [selectedId]);
  return (
    <aside className="w-[332px] shrink-0 bg-panel border-l border-line flex flex-col min-h-0">
      <LayersPanel />
      <div className="flex border-y border-line shrink-0">
        {([['props', 'Properties', LayersIcon], ['light', 'Lighting', Sun], ['scene', 'Scene', Mountain]] as const).map(([id, n, I]) => (
          <button key={id} onClick={() => setTab(id)} className={cn('flex-1 py-2 text-[11px] flex items-center justify-center gap-1.5 border-b-2', tab === id ? 'border-accent text-accent bg-panel2/60' : 'border-transparent text-dim hover:text-fg')}><I size={13} />{n}</button>
        ))}
      </div>
      <div className="flex-1 overflow-auto min-h-0">
        {tab === 'props' && <Props />}{tab === 'light' && <LightingTab />}{tab === 'scene' && <SceneTab />}
      </div>
    </aside>
  );
}

// ---------------- layers ----------------
function LayersPanel() {
  const s = useStore();
  const layers = [...s.project.layers].reverse();
  const sc = s.project.scene;
  const sys: { id: 'sys:lighting' | 'sys:shadow' | 'sys:background'; name: string; icon: typeof Sun; vis: boolean; toggle: () => void }[] = [
    { id: 'sys:lighting', name: 'Lighting', icon: Sun, vis: sc.lightsOn, toggle: () => s.updateScene({ lightsOn: !sc.lightsOn }) },
    { id: 'sys:shadow', name: 'Shadow', icon: Sparkle, vis: sc.shadow.on, toggle: () => s.updateScene({ shadow: { on: !sc.shadow.on } }) },
    { id: 'sys:background', name: 'Background', icon: ImageIcon, vis: sc.bgVisible, toggle: () => s.updateScene({ bgVisible: !sc.bgVisible }) },
  ];
  return (
    <div className="shrink-0 max-h-[262px] flex flex-col">
      <div className="px-3 py-2 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wide text-accent"><span>Layers</span><span className="text-dim font-normal normal-case">{s.project.layers.length} items</span></div>
      <div className="overflow-auto px-1.5 pb-1.5 space-y-0.5">
        {layers.map((l) => {
          const I = KIND_ICON[l.kind]; const on = s.selectedId === l.id;
          return (
            <div key={l.id} onClick={() => s.select(l.id)} className={cn('group flex items-center gap-1.5 pl-1.5 pr-1 py-1 rounded-md cursor-pointer border', on ? 'bg-panel2 border-accent/70' : 'border-transparent hover:bg-panel2/60', !l.visible && 'opacity-50')}>
              <I size={13} className={on ? 'text-accent' : 'text-dim'} />
              <span className="flex-1 truncate text-[11.5px]" dir="auto">{l.name}</span>
              <span className="hidden group-hover:flex items-center">
                <button title="Move up" className="p-0.5 text-dim hover:text-accent" onClick={(e) => { e.stopPropagation(); s.moveLayer(l.id, 1); }}><ChevronUp size={13} /></button>
                <button title="Move down" className="p-0.5 text-dim hover:text-accent" onClick={(e) => { e.stopPropagation(); s.moveLayer(l.id, -1); }}><ChevronDown size={13} /></button>
                <button title="Duplicate" className="p-0.5 text-dim hover:text-accent" onClick={(e) => { e.stopPropagation(); s.duplicateLayer(l.id); }}><Copy size={12} /></button>
                <button title="Delete" className="p-0.5 text-dim hover:text-red-400" onClick={(e) => { e.stopPropagation(); if (!l.locked) s.removeLayer(l.id); else s.notify('Layer is locked', 'err'); }}><Trash2 size={12} /></button>
              </span>
              <button title={l.locked ? 'Unlock' : 'Lock'} className="p-0.5 text-dim hover:text-accent" onClick={(e) => { e.stopPropagation(); s.updateLayer(l.id, { locked: !l.locked }, 'lock'); }}>{l.locked ? <Lock size={12} className="text-accent" /> : <Unlock size={12} />}</button>
              <button title={l.visible ? 'Hide' : 'Show'} className="p-0.5 text-dim hover:text-accent" onClick={(e) => { e.stopPropagation(); s.updateLayer(l.id, { visible: !l.visible }, 'vis'); }}>{l.visible ? <Eye size={13} /> : <EyeOff size={13} />}</button>
            </div>
          );
        })}
        <div className="h-px bg-line/70 my-1" />
        {sys.map((r) => (
          <div key={r.id} onClick={() => s.select(r.id)} className={cn('flex items-center gap-1.5 pl-1.5 pr-1 py-1 rounded-md cursor-pointer border', s.selectedId === r.id ? 'bg-panel2 border-accent/70' : 'border-transparent hover:bg-panel2/60', !r.vis && 'opacity-50')}>
            <r.icon size={13} className="text-dim" /><span className="flex-1 text-[11.5px] italic">{r.name}</span><span className="text-[9px] text-dim uppercase mr-1">system</span>
            <button className="p-0.5 text-dim hover:text-accent" onClick={(e) => { e.stopPropagation(); r.toggle(); }}>{r.vis ? <Eye size={13} /> : <EyeOff size={13} />}</button>
          </div>
        ))}
      </div>
    </div>
  );
}

// ---------------- properties ----------------
type PTab = 'text' | 'object' | 'logo' | 'material' | 'geo' | 'deform' | 'xform';
function Props() {
  const s = useStore();
  const layer = s.project.layers.find((l) => l.id === s.selectedId);
  const [tab, setTab] = useState<PTab>('text');
  const kind = layer?.kind;
  const tabs: [PTab, string][] = !layer ? [] : kind === 'text' ? [['text', 'Text'], ['material', 'Material'], ['geo', '3D'], ['deform', 'Deform'], ['xform', 'Transform']]
    : kind === 'logo' ? [['logo', 'Logo'], ['material', 'Material'], ['geo', '3D'], ['deform', 'Deform'], ['xform', 'Transform']]
      : kind === 'shape' || kind === 'object' ? [['object', kind === 'shape' ? 'Shape' : 'Object'], ['material', 'Material'], ...(kind === 'shape' ? ([['geo', '3D'], ['deform', 'Deform']] as [PTab, string][]) : []), ['xform', 'Transform']]
        : [['object', kind === 'light' ? 'Light' : 'Decor'], ['xform', 'Transform']];
  const cur: PTab = tabs.find((t) => t[0] === tab) ? tab : (tabs[0]?.[0] ?? 'xform');
  if (!layer) return <div className="p-6 text-center text-dim text-[12px]">{s.selectedId?.startsWith('sys:') ? 'Use the Lighting / Scene tabs for system layers.' : 'Select a layer to edit its properties.'}</div>;
  const set = (patch: Parameters<typeof s.updateLayer>[1]) => s.updateLayer(layer.id, patch);
  return (
    <div className={cn(layer.locked && 'opacity-60 pointer-events-none')}>
      <div className="p-3 border-b border-line/70">
        <div className="flex items-center gap-2 mb-2">
          <input dir="auto" value={layer.name} onChange={(e) => set({ name: e.target.value })} className="flex-1 min-w-0 bg-panel2 border border-line rounded px-2 py-1 text-[12px] outline-none focus:border-accent" />
          <span className="text-[9.5px] uppercase tracking-wide text-accent border border-accent/40 rounded px-1.5 py-0.5">{layer.kind}</span>
        </div>
        <Slider label="Layer opacity" value={layer.opacity} min={0} max={1} step={0.01} onChange={(v) => set({ opacity: v })} />
        {layer.locked && <div className="text-[10.5px] text-amber-400">Layer locked — unlock it from the layers list to edit.</div>}
      </div>
      <div className="flex border-b border-line/70 overflow-x-auto">
        {tabs.map(([id, n]) => <button key={id} onClick={() => setTab(id)} className={cn('px-3 py-1.5 text-[11px] whitespace-nowrap border-b-2', cur === id ? 'border-accent text-accent' : 'border-transparent text-dim hover:text-fg')}>{n}</button>)}
      </div>
      {cur === 'text' && <TextTab l={layer} set={set} />}
      {cur === 'logo' && <LogoTab l={layer} set={set} />}
      {cur === 'object' && <ObjectTab l={layer} set={set} />}
      {cur === 'material' && <MaterialTab l={layer} set={set} />}
      {cur === 'geo' && <GeoTab l={layer} set={set} />}
      {cur === 'deform' && <DeformTab l={layer} set={set} />}
      {cur === 'xform' && <XformTab l={layer} set={set} />}
    </div>
  );
}
type SetFn = (p: Parameters<ReturnType<typeof useStore.getState>['updateLayer']>[1]) => void;
interface TP { l: Layer; set: SetFn }

function TextTab({ l, set }: TP) {
  const t = l.text; const file = useRef<HTMLInputElement>(null);
  const fonts = allFonts(); const def = findFont(t.fontId);
  return (
    <>
      <Section title="Content">
        <textarea dir="auto" rows={3} value={t.text} onChange={(e) => set({ text: { text: e.target.value } })} placeholder="Type text (multiple lines supported)…" className="w-full bg-panel2 border border-line rounded-md px-2.5 py-2 text-[13px] outline-none focus:border-accent resize-y mb-2" />
        <div className="flex items-center justify-between mb-2 gap-2"><span className="text-[11px]">Font</span>
          <select value={t.fontId} onChange={(e) => set({ text: { fontId: e.target.value } })} className="bg-panel2 border border-line rounded px-1.5 py-1 text-[11px] outline-none focus:border-accent flex-1 max-w-[200px]">
            <optgroup label="Arabic · عربي">{fonts.filter((f) => f.lang === 'ar' && !f.custom).map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</optgroup>
            <optgroup label="English">{fonts.filter((f) => f.lang === 'en').map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</optgroup>
            {fonts.some((f) => f.custom) && <optgroup label="Imported">{fonts.filter((f) => f.custom).map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</optgroup>}
          </select>
        </div>
        <input ref={file} type="file" accept=".ttf,.otf,.woff" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) importFontFile(f).catch((er) => useStore.getState().notify('Font import failed: ' + er, 'err')); e.target.value = ''; }} />
        <Btn variant="outline" className="w-full mb-2" onClick={() => file.current?.click()}><Upload size={13} />Import TTF / OTF font</Btn>
        {def.weights.length > 1 && <Select label="Font weight" value={String(nearestWeight(def, t.weight))} options={def.weights.map((w) => ({ value: String(w), label: w === 400 ? 'Regular 400' : w === 700 ? 'Bold 700' : w === 900 ? 'Black 900' : String(w) }))} onChange={(v) => set({ text: { weight: +v } })} />}
        <Segmented value={t.align} onChange={(v) => set({ text: { align: v } })} options={[{ value: 'left', label: <AlignLeft size={13} />, title: 'Left' }, { value: 'center', label: <AlignCenter size={13} />, title: 'Center' }, { value: 'right', label: <AlignRight size={13} />, title: 'Right' }]} />
        <div className="text-[10px] text-dim">Arabic joining, RTL and diacritics are shaped with HarfBuzz before extrusion. Multi-line text and mixed Arabic + English lines are reordered automatically (Unicode bidi).</div>
      </Section>
      {isArabic(t.text) && <ArabicAssist t={t} set={set} />}
      <Section title="Typography">
        <Slider label="Font size" value={t.size} min={0.2} max={4} onChange={(v) => set({ text: { size: v } })} />
        <Slider label="Letter spacing" value={t.letterSpacing} min={-0.1} max={0.8} onChange={(v) => set({ text: { letterSpacing: v } })} hint="Applied to Latin letters (Arabic stays connected)" />
        <Slider label="Line height" value={t.lineHeight} min={0.6} max={2.2} onChange={(v) => set({ text: { lineHeight: v } })} />
        <Slider label="Text width" value={t.width} min={0.3} max={2.5} onChange={(v) => set({ text: { width: v } })} />
        <Slider label="Text height" value={t.height} min={0.3} max={2.5} onChange={(v) => set({ text: { height: v } })} />
        <Slider label="Word spacing" value={t.wordSpacing ?? 0} min={-0.3} max={1.5} onChange={(v) => set({ text: { wordSpacing: v } })} />
        <Slider label="Letter jitter (playful tilt)" value={t.jitter ?? 0} min={0} max={1} onChange={(v) => set({ text: { jitter: v } })} hint="Random tilt & baseline per Latin letter" />
        <Select label="Letter case" value={t.textCase ?? 'none'} options={[{ value: 'none', label: 'As typed' }, { value: 'upper', label: 'UPPERCASE' }, { value: 'lower', label: 'lowercase' }]} onChange={(v) => set({ text: { textCase: v } })} />
      </Section>
    </>
  );
}

function LogoTab({ l, set }: TP) {
  const lg = l.logo; const file = useRef<HTMLInputElement>(null);
  const stats = logoStats(lg);
  return (
    <>
      <Section title="Logo — 3D object from your image">
        <div className="flex items-center gap-2 mb-2">
          <div className="w-16 h-16 rounded-lg border border-line checker flex items-center justify-center overflow-hidden shrink-0">{lg.src ? <img src={lg.src} alt="" className="w-full h-full object-contain" /> : <ImagePlus size={18} className="text-dim" />}</div>
          <div className="flex-1 min-w-0">
            <input ref={file} type="file" accept="image/png,image/webp,image/svg+xml,image/gif,image/jpeg" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (f) { const src = await readFileAsDataURL(f); set({ logo: { src, name: f.name + '|' + f.size + '|' + f.lastModified } }); } e.target.value = ''; }} />
            <Btn variant="outline" className="w-full mb-1.5" onClick={() => file.current?.click()}><Upload size={12} />{lg.src ? 'Replace image' : 'Choose logo image'}</Btn>
            <div className="text-[10px] text-dim leading-snug">Transparent PNG / WebP / SVG gives the cleanest 3D silhouette. White or dark backgrounds are also detected automatically.</div>
          </div>
        </div>
        <Segmented value={lg.mode} onChange={(v) => set({ logo: { mode: v } })} options={[{ value: '3d', label: '3D solid (extruded)' }, { value: 'flat', label: 'Flat card' }]} />
        {lg.mode === '3d' && <Toggle label="Keep artwork colours on the front face" value={lg.artFace} onChange={(v) => set({ logo: { artFace: v } })} hint="Off = pure metallic / material look, using the material below" />}
        <Select label="Background separation" value={lg.bgKey} options={[{ value: 'auto', label: 'Auto detect' }, { value: 'alpha', label: 'Use transparency (alpha)' }, { value: 'white', label: 'Remove white background' }, { value: 'dark', label: 'Remove dark background' }]} onChange={(v) => set({ logo: { bgKey: v } })} />
        <Slider label="Logo size" value={l.text.size} min={0.2} max={4} onChange={(v) => set({ text: { size: v } })} />
        {lg.mode === '3d' && <>
          <Slider label="Silhouette threshold" value={lg.threshold} min={0.05} max={0.95} onChange={(v) => set({ logo: { threshold: v } })} hint="Higher = keeps only stronger (more opaque) parts of the image" />
          <Slider label="Edge detail" value={lg.detail} min={64} max={420} step={1} onChange={(v) => set({ logo: { detail: v } })} hint="Grid resolution used to trace the silhouette (higher = finer details, slower)" />
          <Slider label="Simplify" value={lg.simplify} min={0} max={1} onChange={(v) => set({ logo: { simplify: v } })} hint="Removes tiny jaggies — lower keeps more detail" />
          <Slider label="Smooth outline" value={lg.smooth} min={0} max={1} onChange={(v) => set({ logo: { smooth: v } })} hint="Rounds corners of the traced outline" />
          {stats && <div className="text-[10px] text-dim">Traced: <b className="text-fg">{stats.parts}</b> parts · <b className="text-fg">{stats.holes}</b> holes — edit extrusion & material in the 3D / Material tabs.</div>}
        </>}
      </Section>
    </>
  );
}

const PRIMS: { value: import('@/lib/types').ObjectType; label: string }[] = [
  { value: 'sphere', label: 'Sphere' }, { value: 'torus', label: 'Torus' }, { value: 'box', label: 'Rounded box' }, { value: 'knot', label: 'Torus knot' },
  { value: 'icosa', label: 'Icosahedron' }, { value: 'cone', label: 'Cone' }, { value: 'cylinder', label: 'Cylinder' }, { value: 'gem', label: 'Gem' },
  { value: 'jar', label: '🫙 Product · Jar' }, { value: 'bottle', label: '🍾 Product · Bottle' }, { value: 'cup', label: '☕ Product · Cup' }, { value: 'can', label: '🥫 Product · Can' },
  { value: 'tube', label: '🧴 Product · Tube' }, { value: 'carton', label: '📦 Product · Carton' }, { value: 'pill', label: '💊 Product · Pillow box' }, { value: 'podium', label: '🏛 Product · Podium' },
];
function ObjectTab({ l, set }: TP) {
  if (l.kind === 'object') return (
    <>
      <Section title="3D Object & product mockups">
        <Select label="Primitive" value={l.objectType} options={PRIMS.map((p) => ({ value: p.value, label: p.label }))} onChange={(v) => set({ objectType: v })} />
        <div className="text-[10px] text-dim leading-relaxed">Packaging shapes have real wall thickness. Wrap a text layer around them with <b className="text-fg">3D → Cylinder wrap</b> on the text layer.</div>
      </Section>
    </>
  );
  if (l.kind === 'shape') return (
    <>
      <Section title="Shape or icon">
        {l.iconId ? (
          <div className="flex items-center justify-between mb-2 gap-2">
            <span className="text-[11px]">Icon: <b className="text-accent">{ICONS.find((i) => i.id === l.iconId)?.name}</b></span>
            <Btn variant="outline" onClick={() => set({ iconId: null })}>Use basic shape</Btn>
          </div>
        ) : <Select label="Shape" value={l.shapeType} options={['rect', 'rounded', 'circle', 'star', 'heart', 'hexagon', 'badge', 'diamond']} onChange={(v) => set({ shapeType: v })} />}
      </Section>
      {!l.iconId && <IconPicker onPick={(id) => set({ iconId: id })} />}
    </>
  );
  if (l.kind === 'decoration') return (
    <Section title="Decoration">
      <Select label="Type" value={l.deco.type} options={['sparkles', 'stars', 'bokeh', 'dust']} onChange={(v) => set({ deco: { type: v } })} />
      <Slider label="Count" value={l.deco.count} min={1} max={200} step={1} onChange={(v) => set({ deco: { count: v } })} />
      <Slider label="Spread" value={l.deco.spread} min={1} max={16} onChange={(v) => set({ deco: { spread: v } })} />
      <Slider label="Size" value={l.deco.size} min={0.05} max={2} onChange={(v) => set({ deco: { size: v } })} />
      <Slider label="Random seed" value={l.deco.seed} min={1} max={99} step={1} onChange={(v) => set({ deco: { seed: v } })} />
      <ColorField label="Colour" value={l.deco.color} onChange={(v) => set({ deco: { color: v } })} />
    </Section>
  );
  return (
    <Section title="Light layer">
      <Select label="Type" value={l.light.type} options={['point', 'spot']} onChange={(v) => set({ light: { type: v } })} />
      <Slider label="Intensity" value={l.light.intensity} min={0} max={300} step={1} onChange={(v) => set({ light: { intensity: v } })} />
      <ColorField label="Colour" value={l.light.color} onChange={(v) => set({ light: { color: v } })} />
      <div className="text-[10px] text-dim">Adds an extra real light to the scene. Move it with the Transform tab or the Move tool.</div>
    </Section>
  );
}

const TEXTURES: { value: TextureId; label: string }[] = [
  { value: 'none', label: 'None (smooth)' }, { value: 'brushed', label: 'Brushed Metal' }, { value: 'carbon', label: 'Carbon Hex' }, { value: 'glitter', label: 'Glitter' }, { value: 'diamond', label: 'Diamond' },
  { value: 'water', label: 'Water Drops' }, { value: 'islamic', label: 'Islamic Geometric' }, { value: 'foil', label: 'Metallic Foil' }, { value: 'roughgold', label: 'Rough Gold' }, { value: 'hammered', label: 'Hammered' }, { value: 'leather', label: 'Leather' }, { value: 'wood', label: 'Wood grain' }, { value: 'scales', label: 'Dragon scales' }, { value: 'knurl', label: 'Knurled steel' }, { value: 'sand', label: 'Sandblasted' }, { value: 'crackle', label: 'Crackle glaze' }, { value: 'ripple', label: 'Liquid ripple' }, { value: 'weave', label: 'Basket weave' },
  { value: 'custom', label: 'Custom normal map' },
];
function MaterialTab({ l, set }: TP) {
  const m = l.mat; const sm = (p: Partial<typeof m>) => set({ mat: p }); const nm = useRef<HTMLInputElement>(null);
  return (
    <>
      <Section title="Colours · Double-layer casing">
        <ColorField label="Inner face" value={m.faceColor} onChange={(v) => sm({ faceColor: v })} />
        <ColorField label="Side face" value={m.sideColor} onChange={(v) => sm({ sideColor: v })} />
        <ColorField label="Outer rim (bevel)" value={m.rimColor} onChange={(v) => sm({ rimColor: v })} />
        <Toggle label="Gradient overlay (face & rim)" value={m.gradientOn} onChange={(v) => sm({ gradientOn: v })} />
        {m.gradientOn && <>
          <ColorField label="Gradient top" value={m.gradient[0]} onChange={(v) => sm({ gradient: [v, m.gradient[1], m.gradient[2]] })} />
          <ColorField label="Gradient middle" value={m.gradient[1]} onChange={(v) => sm({ gradient: [m.gradient[0], v, m.gradient[2]] })} />
          <ColorField label="Gradient bottom" value={m.gradient[2]} onChange={(v) => sm({ gradient: [m.gradient[0], m.gradient[1], v] })} />
          <Slider label="Gradient angle" value={m.gradientAngle} min={0} max={360} step={1} unit="°" onChange={(v) => sm({ gradientAngle: v })} />
        </>}
      </Section>
      <Section title="PBR surface">
        <Slider label="Metalness" value={m.metalness} min={0} max={1} onChange={(v) => sm({ metalness: v })} />
        <Slider label="Roughness" value={m.roughness} min={0} max={1} onChange={(v) => sm({ roughness: v })} />
        <Slider label="Clearcoat" value={m.clearcoat} min={0} max={1} onChange={(v) => sm({ clearcoat: v })} />
        <Slider label="Clearcoat roughness" value={m.clearcoatRoughness} min={0} max={1} onChange={(v) => sm({ clearcoatRoughness: v })} />
        <Slider label="Reflection" value={m.reflection} min={0} max={4} onChange={(v) => sm({ reflection: v })} />
        <Slider label="Specular" value={m.specular} min={0} max={1} onChange={(v) => sm({ specular: v })} />
        <Slider label="Iridescence" value={m.iridescence} min={0} max={1} onChange={(v) => sm({ iridescence: v })} />
      </Section>
      <Section title="Shine, gloss & glass" open={false}>
        <Slider label="Shine boost (quick gloss)" value={m.shine} min={0} max={1} onChange={(v) => sm({ shine: v })} hint="Adds a sharp clearcoat highlight" />
        <Slider label="Sheen (satin / velvet)" value={m.sheen} min={0} max={1} onChange={(v) => sm({ sheen: v })} />
        {m.sheen > 0 && <><ColorField label="Sheen colour" value={m.sheenColor} onChange={(v) => sm({ sheenColor: v })} /><Slider label="Sheen roughness" value={m.sheenRoughness} min={0} max={1} onChange={(v) => sm({ sheenRoughness: v })} /></>}
        <Slider label="Anisotropy (stretched highlights)" value={m.anisotropy} min={0} max={1} onChange={(v) => sm({ anisotropy: v })} />
        {m.anisotropy > 0 && <Slider label="Anisotropy rotation" value={m.anisotropyRotation} min={0} max={180} step={1} unit="°" onChange={(v) => sm({ anisotropyRotation: v })} />}
        <ColorField label="Specular tint" value={m.specularTint} onChange={(v) => sm({ specularTint: v })} />
        <Slider label="Dispersion (glass rainbow edges)" value={m.dispersion} min={0} max={5} onChange={(v) => sm({ dispersion: v })} />
        <ColorField label="Glass tint (absorption)" value={m.tint} onChange={(v) => sm({ tint: v })} />
        <Slider label="Tint distance (0 = off)" value={m.tintDistance} min={0} max={6} onChange={(v) => sm({ tintDistance: v })} />
      </Section>
      <Section title="Opacity & transparency" open={false}>
        <Slider label="Opacity" value={m.opacity} min={0} max={1} onChange={(v) => sm({ opacity: v })} />
        <Slider label="Transparency (glass)" value={m.transmission} min={0} max={1} onChange={(v) => sm({ transmission: v })} />
        <Slider label="IOR (refraction)" value={m.ior} min={1} max={2.4} onChange={(v) => sm({ ior: v })} />
        <Slider label="Thickness" value={m.thickness} min={0} max={3} onChange={(v) => sm({ thickness: v })} />
      </Section>
      <Section title="Emission / glow" open={false}>
        <ColorField label="Emissive colour (face)" value={m.emissive} onChange={(v) => sm({ emissive: v })} />
        <Slider label="Emissive intensity" value={m.emissiveIntensity} min={0} max={6} onChange={(v) => sm({ emissiveIntensity: v })} />
        <Slider label="Side / rim glow" value={m.sideGlow} min={0} max={1} onChange={(v) => sm({ sideGlow: v })} />
      </Section>
      <Section title="Real PBR material sets (photo-scanned)" open={!!m.pbr}>
        <Select label="PBR set" value={m.pbr ?? ''} options={[{ value: '', label: 'None (procedural)' }, ...PBR_LIST.map((p) => ({ value: p.id, label: `${p.name} · ${p.group}` }))]} onChange={(v) => sm({ pbr: (v || null) as typeof m.pbr })} />
        {m.pbr && <div className="text-[10px] text-dim leading-relaxed mb-1.5">Albedo + normal + roughness maps. Scale is the <b className="text-fg">Scale</b> slider below. Credit: {PBR_LIST.find((p) => p.id === m.pbr)?.credit}.</div>}
        <div className="grid grid-cols-3 gap-1.5">
          {PBR_LIST.map((p) => (
            <button key={p.id} onClick={() => sm({ pbr: p.id, texture: 'none', gradientOn: false })} title={`${p.name} — ${p.credit}`}
              className={cn('rounded-md border overflow-hidden text-[9.5px] leading-tight py-1 px-1 text-center hover:border-accent', m.pbr === p.id ? 'border-accent text-accent' : 'border-line text-dim')}>
              {p.albedo ? <img src={p.albedo} alt="" className="w-full h-9 object-cover rounded-sm mb-1" /> : <div className="w-full h-9 rounded-sm mb-1" style={{ background: 'repeating-linear-gradient(45deg,#333,#333 3px,#555 3px,#555 6px)' }} />}
              {p.name}
            </button>
          ))}
        </div>
      </Section>
      <Section title="Surface texture & normal maps" open={m.texture !== 'none'}>
        <Select label="Texture" value={m.texture} options={TEXTURES} onChange={(v) => sm({ texture: v })} />
        <Slider label="Scale" value={m.textureScale} min={0.2} max={6} onChange={(v) => sm({ textureScale: v })} />
        <Slider label="Strength" value={m.textureStrength} min={0} max={2} onChange={(v) => sm({ textureStrength: v })} />
        <input ref={nm} type="file" accept="image/*" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (f) sm({ customAlbedo: await readFileAsDataURL(f) }); e.target.value = ''; }} />
        <Btn variant="outline" className="w-full" onClick={() => nm.current?.click()}><Upload size={13} />Upload texture image (colour / pattern)</Btn>
        {(m.customAlbedo) && (
          <div className="flex gap-1.5 mt-1.5">
            <span className="w-9 h-9 rounded border border-line shrink-0" style={{ backgroundImage: `url(${m.customAlbedo})`, backgroundSize: 'cover' }} />
            <Btn variant="outline" className="flex-1" onClick={() => sm({ customAlbedo: null })}>Remove texture image</Btn>
          </div>
        )}
      </Section>
      <SaveMaterialBlock />
    </>
  );
}

function SaveMaterialBlock() {
  const s = useStore(); const [name, setName] = useState('');
  const save = () => { const n = name.trim(); if (!n) { s.notify('Type a name for your material', 'err'); return; } s.saveUserMaterial(n); setName(''); };
  return (
    <Section title="Save as my material" open={false}>
      <div className="text-[10px] text-dim mb-2 leading-relaxed">Save the selected layer's material to your personal library — reuse it on any text or logo in one click (left <b className="text-fg">Materials</b> tab).</div>
      <div className="flex gap-1.5">
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Material name…" className="flex-1 min-w-0 bg-panel2 border border-line rounded px-2 py-1 text-[11.5px] outline-none focus:border-accent" />
        <Btn variant="solid" onClick={save}><Plus size={12} />Add</Btn>
      </div>
    </Section>
  );
}

function ArabicAssist({ t, set }: { t: Layer['text']; set: SetFn }) {
  const s = useStore(); const [sg, setSg] = useState<Suggest | null>(null); const [level, setLevel] = useState<'light' | 'full'>('light');
  const run = () => setSg(suggestArabic(t.text, t));
  const applyFont = () => { if (!sg) return; set({ text: { fontId: sg.fontId, weight: sg.weight, letterSpacing: sg.letterSpacing, wordSpacing: sg.wordSpacing, lineHeight: sg.lineHeight } }); s.notify(`Font: ${sg.fontName} + tuned spacing`, 'ok'); };
  const applyTash = () => { const r = autoTashkeel(t.text, level); set({ text: { text: r.text } }); s.notify(r.note, 'ok'); };
  const undo = () => { set({ text: { text: removeTashkeel(t.text) } }); s.notify('تم إزالة التشكيل — Tashkeel removed', 'ok'); };
  return (
    <Section title="Arabic AI assistant · مساعد الخط العربي" open>
      <div className="text-[10px] text-dim mb-2 leading-relaxed">تحليل محلي بالكامل (بدون إنترنت): اقتراح الخط المناسب للكلمة، ضبط التباعد، وتشكيل تلقائي.</div>
      <Btn variant="solid" className="w-full mb-2" onClick={run}><Sparkles size={13} />اقترح الخط والتباعد — Suggest font &amp; spacing</Btn>
      {sg && (
        <div className="rounded border border-accent/40 bg-panel2/60 p-2 mb-2">
          <div className="text-[11.5px] mb-1">Suggested font: <b className="text-accent">{sg.fontName}</b></div>
          <div className="text-[10px] text-dim leading-relaxed mb-1.5">{sg.why}</div>
          <div className="text-[10px] text-dim mb-2">Spacing: letter {sg.letterSpacing} · word {sg.wordSpacing} · line height {sg.lineHeight}</div>
          <Btn variant="outline" className="w-full" onClick={applyFont}>تطبيق الخط والتباعد — Apply font &amp; spacing</Btn>
        </div>
      )}
      <div className="border-t border-line/60 pt-2 mt-1">
        <div className="flex gap-1.5 mb-1.5">
          <Segmented value={level} onChange={(v) => setLevel(v)} options={[{ value: 'light', label: 'تشكيل خفيف' }, { value: 'full', label: 'كامل (إرشادي)' }]} />
        </div>
        <div className="flex gap-1.5">
          <Btn variant="solid" className="flex-1" onClick={applyTash}>تشكيل تلقائي — Auto tashkeel</Btn>
          <Btn variant="outline" onClick={undo} title="Remove all diacritics">إزالة</Btn>
        </div>
        <div className="text-[10px] text-dim mt-1.5 leading-relaxed">تشكيل قائم على قاموس كلمات شائعة + قواعد حذرة. راجعه دائماً قبل الاستخدام الرسمي.</div>
      </div>
    </Section>
  );
}

function GeoTab({ l, set }: TP) {
  const g = l.geo; const sg = (p: Partial<typeof g>) => set({ geo: p });
  return (
    <>
      <Section title="Extrusion & bevel">
        <Slider label="Extrusion depth" value={g.depth} min={0.02} max={2} onChange={(v) => sg({ depth: v })} />
        <Select label="Edge style" value={g.edgeStyle} options={[{ value: 'round', label: 'Rounded (smooth)' }, { value: 'chamfer', label: 'Chamfer' }, { value: 'sharp', label: 'Sharp (no bevel)' }]} onChange={(v) => sg({ edgeStyle: v })} />
        <Slider label="Bevel depth" value={g.bevelDepth} min={0} max={0.35} onChange={(v) => sg({ bevelDepth: v })} />
        <Slider label="Bevel size" value={g.bevelSize} min={0} max={0.14} onChange={(v) => sg({ bevelSize: v })} />
        <Slider label="Bevel segments" value={g.bevelSegments} min={1} max={10} step={1} onChange={(v) => sg({ bevelSegments: v })} />
        <Slider label="Curve smoothness" value={g.curveSegments} min={3} max={24} step={1} onChange={(v) => sg({ curveSegments: v })} />
        <Slider label="Smooth shading angle" value={g.smooth} min={0} max={180} step={1} unit="°" onChange={(v) => sg({ smooth: v })} hint="Low = faceted (diamond look), high = fully smooth" />
        <Slider label="Inflate" value={g.inflate} min={0} max={2} onChange={(v) => sg({ inflate: v })} hint="Balloon-like puffed letters" />
      </Section>
      <Section title="Label wrap · curve around a product" open={!!g.wrap}>
        <Slider label="Cylinder wrap (0 = flat, 1 = full 360°)" value={g.wrap ?? 0} min={0} max={1} onChange={(v) => sg({ wrap: v })} hint="Bends the whole extrusion around a cylinder — perfect for jars, bottles, cans and cups" />
        {(g.wrap ?? 0) > 0 && <div className="text-[10px] text-dim mb-1.5 leading-relaxed">Tip: add a <b className="text-fg">Product</b> 3D object (jar / bottle / can / cup) and move the wrapped text onto it — or use the <b className="text-fg">Quick → 3D Relief → Wrap 360° label</b> button.</div>}
      </Section>
      <Section title="Sculpt · taper, lean & relief" open={!!(g.taper || g.leanX || g.leanY || g.relief)}>
        <Slider label="Vanishing taper" value={g.taper} min={-0.8} max={0.95} onChange={(v) => sg({ taper: v })} hint="Back face shrinks toward the centre (perspective extrusion)" />
        <Slider label="Extrusion lean X" value={g.leanX} min={-1.5} max={1.5} onChange={(v) => sg({ leanX: v })} hint="Slant the extrusion sideways (long-shadow / retro look)" />
        <Slider label="Extrusion lean Y" value={g.leanY} min={-1.5} max={1.5} onChange={(v) => sg({ leanY: v })} />
        <Slider label="Surface relief (real geometry)" value={g.relief} min={0} max={2} onChange={(v) => sg({ relief: v })} hint="Noise displacement of the face geometry — rock / ice / lava" />
        {g.relief > 0 && <Slider label="Relief scale" value={g.reliefScale} min={0.3} max={4} onChange={(v) => sg({ reliefScale: v })} />}
      </Section>
      <Section title="Double-layered casing" open={g.casing}>
        <Toggle label="Outer glass casing shell" value={g.casing} onChange={(v) => sg({ casing: v })} />
        {g.casing && <>
          <Slider label="Shell thickness" value={g.casingThickness} min={0.005} max={0.15} onChange={(v) => sg({ casingThickness: v })} />
          <Slider label="Shell opacity" value={g.casingOpacity} min={0.05} max={1} onChange={(v) => sg({ casingOpacity: v })} />
          <ColorField label="Shell colour" value={g.casingColor} onChange={(v) => sg({ casingColor: v })} />
        </>}
      </Section>
    </>
  );
}

function DeformTab({ l, set }: TP) {
  const d = l.deform; const sd = (p: Partial<typeof d>) => set({ deform: p });
  return (
    <Section title="Warp & deform">
      <Slider label="Arc bend" value={d.bend} min={-180} max={180} step={1} unit="°" onChange={(v) => sd({ bend: v })} />
      <Slider label="Italic skew" value={d.skew} min={-45} max={45} step={1} unit="°" onChange={(v) => sd({ skew: v })} />
      <Slider label="Wave" value={d.wave} min={-1} max={1} onChange={(v) => sd({ wave: v })} />
      <Slider label="Wave / flag frequency" value={d.waveFreq} min={0.2} max={5} onChange={(v) => sd({ waveFreq: v })} />
      <Slider label="Flag" value={d.flag} min={-1} max={1} onChange={(v) => sd({ flag: v })} />
      <Slider label="Twist" value={d.twist} min={-360} max={360} step={1} unit="°" onChange={(v) => sd({ twist: v })} />
      <Slider label="Bulge" value={d.bulge} min={-1} max={1} onChange={(v) => sd({ bulge: v })} />
      <Slider label="Perspective taper" value={d.perspective} min={-0.7} max={0.7} onChange={(v) => sd({ perspective: v })} />
      <Btn variant="outline" className="w-full" onClick={() => set({ deform: { bend: 0, skew: 0, wave: 0, twist: 0, flag: 0, bulge: 0, perspective: 0 } })}>Reset deformation</Btn>
    </Section>
  );
}

function XformTab({ l, set }: TP) {
  const ax = ['X', 'Y', 'Z'] as const;
  const uni = (l.scale[0] + l.scale[1] + l.scale[2]) / 3;
  return (
    <>
      <Section title="Position">{ax.map((a, i) => <Slider key={a} label={a} value={l.pos[i]} min={-12} max={12} step={0.01} onChange={(v) => { const p = [...l.pos] as Layer['pos']; p[i] = v; set({ pos: p }); }} />)}</Section>
      <Section title="Rotation (3D)">{ax.map((a, i) => <Slider key={a} label={`Rotation ${a}`} value={l.rot[i]} min={-180} max={180} step={1} unit="°" onChange={(v) => { const p = [...l.rot] as Layer['rot']; p[i] = v; set({ rot: p }); }} />)}</Section>
      <Section title="Scale">
        <Slider label="Uniform" value={uni} min={0.05} max={5} onChange={(v) => set({ scale: [v, v, v] })} />
        {ax.map((a, i) => <Slider key={a} label={a} value={l.scale[i]} min={0.05} max={5} onChange={(v) => { const p = [...l.scale] as Layer['scale']; p[i] = v; set({ scale: p }); }} />)}
      </Section>
    </>
  );
}

// ---------------- lighting studio ----------------
function LightBlock({ name, k }: { name: string; k: 'key' | 'fill' | 'rim' | 'back' | 'top' | 'bounce' }) {
  const s = useStore(); const L = s.project.scene.lights[k];
  const up = (p: Partial<typeof L>) => s.updateScene({ lights: { [k]: p } });
  return (
    <Section title={name} open={k === 'key'} right={<span onClick={(e) => { e.stopPropagation(); up({ on: !L.on }); }} className={cn('text-[9px] px-1.5 py-0.5 rounded border', L.on ? 'border-accent text-accent' : 'border-line text-dim')}>{L.on ? 'ON' : 'OFF'}</span>}>
      <Slider label="Intensity" value={L.intensity} min={0} max={10} onChange={(v) => up({ intensity: v })} />
      <ColorField label="Colour" value={L.color} onChange={(v) => up({ color: v })} />
      <Slider label="Softbox size" value={L.size ?? 1} min={0.3} max={3} onChange={(v) => up({ size: v })} hint="Bigger = softer, wider reflections" />
      {(['X', 'Y', 'Z'] as const).map((a, i) => <Slider key={a} label={`Position ${a}`} value={L.pos[i]} min={-20} max={20} step={0.1} onChange={(v) => { const p = [...L.pos] as typeof L.pos; p[i] = v; up({ pos: p }); }} />)}
    </Section>
  );
}
function LightingTab() {
  const s = useStore(); const sc = s.project.scene; const fx = sc.fx;
  const u = s.updateScene;
  return (
    <>
      <Section title="Studio rig (3-point + back)">
        <Toggle label="Lighting rig enabled" value={sc.lightsOn} onChange={(v) => u({ lightsOn: v })} />
        <Slider label="Ambient fill" value={sc.ambient} min={0} max={2} onChange={(v) => u({ ambient: v })} />
        <Slider label="Exposure" value={sc.exposure} min={0.2} max={2.5} onChange={(v) => u({ exposure: v })} />
      </Section>
      <LightBlock name="Key light" k="key" /><LightBlock name="Fill light" k="fill" /><LightBlock name="Rim light" k="rim" /><LightBlock name="Back light" k="back" /><LightBlock name="Top light" k="top" /><LightBlock name="Bounce light (from below)" k="bounce" />
      <Section title="Reflections & highlights">
        <Select label="Reflection environment" value={sc.env} options={['studio', 'luxury', 'warm', 'cool', 'neon', 'crystal', 'white', 'dark', 'tunnel']} onChange={(v) => u({ env: v })} />
        <Slider label="Natural reflections" value={sc.envIntensity} min={0} max={3} onChange={(v) => u({ envIntensity: v })} />
        <Slider label="Specular highlights" value={fx.highlights} min={0} max={3} onChange={(v) => u({ fx: { highlights: v } })} />
        <Slider label="Environment rotation" value={sc.envRotation ?? 0} min={0} max={360} step={1} unit="°" onChange={(v) => u({ envRotation: v })} hint="Rotates where reflections fall on the letters" />
        <Slider label="Reflection blur" value={sc.envBlur ?? 0} min={0} max={0.4} onChange={(v) => u({ envBlur: v })} hint="Soft, brushed reflections" />
        <Select label="Tone mapping" value={sc.tone ?? 'neutral'} options={[{ value: 'neutral', label: 'Neutral (true colours)' }, { value: 'aces', label: 'ACES cinematic' }, { value: 'agx', label: 'AgX filmic' }, { value: 'cineon', label: 'Cineon film' }, { value: 'linear', label: 'Linear' }]} onChange={(v) => u({ tone: v })} />
      </Section>
      <Section title="Shadows" open={s.selectedId === 'sys:shadow'}>
        <Toggle label="Enable shadows" value={sc.shadow.on} onChange={(v) => u({ shadow: { on: v } })} />
        <Slider label="Shadow opacity" value={sc.shadow.opacity} min={0} max={1} onChange={(v) => u({ shadow: { opacity: v } })} />
        <Slider label="Softness" value={sc.shadow.softness} min={1} max={12} onChange={(v) => u({ shadow: { softness: v } })} />
        <Select label="Shadow quality" value={sc.shadow.quality ?? 'std'} options={[{ value: 'std', label: 'Standard (2048)' }, { value: 'high', label: 'High (4096 · softer)' }]} onChange={(v) => u({ shadow: { quality: v } })} />
        <Toggle label="Contact shadows" value={sc.shadow.contact} onChange={(v) => u({ shadow: { contact: v } })} />
        <ColorField label="Shadow colour" value={sc.shadow.color ?? '#000000'} onChange={(v) => u({ shadow: { color: v } })} />
      </Section>
      <Section title="Post effects">
        <Toggle label="Bloom" value={fx.bloom.on} onChange={(v) => u({ fx: { bloom: { on: v } } })} />
        {fx.bloom.on && <><Slider label="Strength" value={fx.bloom.strength} min={0} max={2} onChange={(v) => u({ fx: { bloom: { strength: v } } })} /><Slider label="Radius" value={fx.bloom.radius} min={0} max={1.5} onChange={(v) => u({ fx: { bloom: { radius: v } } })} /><Slider label="Threshold" value={fx.bloom.threshold} min={0} max={1.2} onChange={(v) => u({ fx: { bloom: { threshold: v } } })} /></>}
        <Toggle label="Neon bloom (wide halo)" value={fx.neon.on} onChange={(v) => u({ fx: { neon: { on: v } } })} />
        {fx.neon.on && <><Slider label="Strength" value={fx.neon.strength} min={0} max={3} onChange={(v) => u({ fx: { neon: { strength: v } } })} /><Slider label="Radius" value={fx.neon.radius} min={0} max={1.5} onChange={(v) => u({ fx: { neon: { radius: v } } })} /><Slider label="Threshold" value={fx.neon.threshold} min={0} max={1.2} onChange={(v) => u({ fx: { neon: { threshold: v } } })} /></>}
        <Toggle label="Ambient occlusion" value={fx.ao.on} onChange={(v) => u({ fx: { ao: { on: v } } })} />
        {fx.ao.on && <>
          <Slider label="AO intensity" value={fx.ao.intensity} min={0} max={1} onChange={(v) => u({ fx: { ao: { intensity: v } } })} />
          <Slider label="AO radius" value={fx.ao.radius ?? 0.45} min={0.05} max={2} onChange={(v) => u({ fx: { ao: { radius: v } } })} hint="How far the occlusion reaches (world units)" />
          <Slider label="AO samples (quality)" value={fx.ao.samples ?? 16} min={4} max={32} step={1} onChange={(v) => u({ fx: { ao: { samples: v } } })} hint="More samples = smoother, slower" />
        </>}
        <Toggle label="Lens glow" value={fx.lensGlow.on} onChange={(v) => u({ fx: { lensGlow: { on: v } } })} />
        {fx.lensGlow.on && <><Slider label="Intensity" value={fx.lensGlow.intensity} min={0} max={1.5} onChange={(v) => u({ fx: { lensGlow: { intensity: v } } })} /><ColorField label="Glow colour" value={fx.lensGlow.color} onChange={(v) => u({ fx: { lensGlow: { color: v } } })} /></>}
        <Toggle label="Shine sweep" value={fx.sweep.on} onChange={(v) => u({ fx: { sweep: { on: v } } })} />
        {fx.sweep.on && <><Slider label="Speed (0 = static)" value={fx.sweep.speed} min={0} max={1.5} onChange={(v) => u({ fx: { sweep: { speed: v } } })} /><Slider label="Position (static)" value={fx.sweep.pos} min={0} max={1} onChange={(v) => u({ fx: { sweep: { pos: v } } })} /><Slider label="Intensity" value={fx.sweep.intensity} min={0} max={200} step={1} onChange={(v) => u({ fx: { sweep: { intensity: v } } })} /><ColorField label="Sweep colour" value={fx.sweep.color} onChange={(v) => u({ fx: { sweep: { color: v } } })} /></>}
      </Section>
      <Section title="Cinematic finish" open={false}>
        <Toggle label="Vignette" value={!!fx.vignette?.on} onChange={(v) => u({ fx: { vignette: { on: v } } })} />
        {fx.vignette?.on && <Slider label="Vignette strength" value={fx.vignette.strength} min={0} max={1} onChange={(v) => u({ fx: { vignette: { strength: v } } })} />}
        <Toggle label="Film grain" value={!!fx.grain?.on} onChange={(v) => u({ fx: { grain: { on: v } } })} />
        {fx.grain?.on && <Slider label="Grain amount" value={fx.grain.strength} min={0} max={1} onChange={(v) => u({ fx: { grain: { strength: v } } })} />}
        <Toggle label="Chromatic aberration" value={!!fx.aberration?.on} onChange={(v) => u({ fx: { aberration: { on: v } } })} />
        {fx.aberration?.on && <Slider label="Aberration amount" value={fx.aberration.strength} min={0} max={1} onChange={(v) => u({ fx: { aberration: { strength: v } } })} />}
        <div className="text-[10px] text-dim">Finishing effects are skipped in transparent exports to keep the alpha clean.</div>
      </Section>
    </>
  );
}

// ---------------- scene / background ----------------
function SceneTab() {
  const s = useStore(); const sc = s.project.scene; const bg = sc.bg; const u = s.updateScene;
  const img = useRef<HTMLInputElement>(null);
  const [name, setName] = useState('');
  const row = (n: ReactNode) => <div className="mb-2">{n}</div>;
  return (
    <>
      <Section title={`Background · ${sc.name}`}>
        <Segmented value={bg.type} onChange={(v) => u({ bg: { type: v }, bgVisible: true })} options={[{ value: 'color', label: 'Color' }, { value: 'gradient', label: 'Linear' }, { value: 'radial', label: 'Radial' }, { value: 'image', label: 'Image' }, { value: 'transparent', label: 'None' }]} />
        {bg.type !== 'transparent' && bg.type !== 'image' && (() => {
          const stops = bg.stops && bg.stops.length >= 2 ? bg.stops : [bg.color, bg.color2];
          const setStops = (arr: string[]) => u({ bg: { stops: arr, color: arr[0], color2: arr[arr.length - 1] } });
          return <>
            <div className={lbl + ' mb-1'}>Colour stops ({stops.length}) — 4-stop gradient ready</div>
            {stops.map((c, i) => <ColorField key={i} label={i === 0 ? (bg.type === 'radial' ? 'Centre' : 'Stop 1') : i === stops.length - 1 ? (bg.type === 'radial' ? 'Edge' : `Stop ${i + 1}`) : `Stop ${i + 1}`} value={c} onChange={(v) => { const a = [...stops]; a[i] = v; setStops(a); }} />)}
            <div className="flex gap-1.5 mb-2">
              <Btn variant="outline" className="flex-1" disabled={stops.length >= 4} onClick={() => setStops([...stops.slice(0, -1), stops[Math.max(0, stops.length - 2)], stops[stops.length - 1]])}>+ Add stop</Btn>
              <Btn variant="outline" className="flex-1" disabled={stops.length <= 2} onClick={() => setStops(stops.length === 3 ? [stops[0], stops[2]] : [stops[0], stops[2], stops[3]])}>− Remove stop</Btn>
              <Btn variant="outline" onClick={() => u({ bg: { stops: undefined } })}>Reset</Btn>
            </div>
            {bg.type === 'gradient' && <Slider label="Gradient angle" value={bg.angle} min={0} max={360} step={1} unit="°" onChange={(v) => u({ bg: { angle: v } })} />}
            <Select label="Pattern overlay" value={bg.pattern ?? 'none'} options={[{ value: 'none', label: 'None' }, { value: 'grid', label: 'Grid' }, { value: 'dots', label: 'Dots (halftone)' }, { value: 'stripes', label: 'Diagonal stripes' }, { value: 'rays', label: 'Sunburst rays' }, { value: 'waves', label: 'Waves' }, { value: 'rings', label: 'Rings' }, { value: 'diamonds', label: 'Diamonds' }, { value: 'hex', label: 'Hexagons' }, { value: 'stars', label: 'Stars' }, { value: 'bokeh', label: 'Bokeh' }, { value: 'noise', label: 'Film grain' }]} onChange={(v) => u({ bg: { pattern: v } })} />
            {(bg.pattern ?? 'none') !== 'none' && <>
              <ColorField label="Pattern colour" value={bg.patternColor ?? '#ffffff'} onChange={(v) => u({ bg: { patternColor: v } })} />
              <Slider label="Pattern opacity" value={bg.patternOpacity ?? 0.16} min={0} max={1} onChange={(v) => u({ bg: { patternOpacity: v } })} />
              <Slider label="Pattern scale" value={bg.patternScale ?? 1} min={0.3} max={3} onChange={(v) => u({ bg: { patternScale: v } })} />
            </>}
          </>;
        })()}
        {bg.type === 'image' && <>
          <input ref={img} type="file" accept="image/*" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (f) u({ bg: { type: 'image', image: await readFileAsDataURL(f) } }); e.target.value = ''; }} />
          <Btn variant="outline" className="w-full mb-2" onClick={() => img.current?.click()}><Upload size={13} />{bg.image ? 'Replace image' : 'Upload background image'}</Btn>
          <Select label="Fit" value={bg.fit} options={['cover', 'contain']} onChange={(v) => u({ bg: { fit: v } })} />
          <ColorField label="Letterbox colour" value={bg.color} onChange={(v) => u({ bg: { color: v } })} />
        </>}
        {row(<Btn variant="outline" className="w-full" onClick={() => u({ bg: { type: 'transparent' }, bgVisible: false })}><Wand2 size={13} />Remove background (transparent PNG)</Btn>)}
      </Section>
      <Section title="Floor & reflections">
        <Select label="Floor" value={sc.floor.type} options={[{ value: 'none', label: 'None' }, { value: 'shadow', label: 'Shadow catcher' }, { value: 'glossy', label: 'Glossy reflective' }, { value: 'marble', label: 'Marble' }, { value: 'concrete', label: 'Concrete' }, { value: 'podium', label: 'Gold podium' }] as { value: SceneSettings['floor']['type']; label: string }[]} onChange={(v) => u({ floor: { type: v } })} />
        <ColorField label="Floor colour" value={sc.floor.color} onChange={(v) => u({ floor: { color: v } })} />
        <Slider label="Floor roughness" value={sc.floor.roughness} min={0} max={1} onChange={(v) => u({ floor: { roughness: v } })} />
        <Slider label="Mirror reflection" value={sc.floor.reflect} min={0} max={1} onChange={(v) => u({ floor: { reflect: v } })} />
      </Section>
      <Section title="Environment decor" open={sc.decor !== 'none'}>
        <Select label="Decor" value={sc.decor} options={['none', 'tunnel', 'abstract', 'cyber', 'crystal', 'stars', 'spotlight']} onChange={(v) => u({ decor: v })} />
        <ColorField label="Colour A" value={sc.decorColor} onChange={(v) => u({ decorColor: v })} />
        <ColorField label="Colour B" value={sc.decorColor2} onChange={(v) => u({ decorColor2: v })} />
      </Section>
      <Section title="Camera">
        <Slider label="Perspective (FOV)" value={s.project.camera.fov} min={10} max={90} step={1} unit="°" onChange={(v) => s.commit((p) => ({ ...p, camera: { ...p.camera, fov: v } }), 'fov')} />
      </Section>
      <Section title="Favourite scenes">
        <div className="flex gap-1.5"><input value={name} onChange={(e) => setName(e.target.value)} placeholder="Name…" className="flex-1 min-w-0 bg-panel2 border border-line rounded px-2 py-1 text-[11.5px] outline-none focus:border-accent" /><Btn variant="outline" onClick={() => { s.saveFavScene(name.trim() || sc.name || 'My scene'); setName(''); }}><Star size={12} />Save</Btn></div>
        <div className={lbl + ' mt-2'}>Saved in the Scenes library tab</div>
      </Section>
    </>
  );
}

function IconPicker({ onPick }: { onPick: (id: string) => void }) {
  const [q, setQ] = useState('');
  const list = ICONS.filter((i) => !q.trim() || (i.name + ' ' + i.id).toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <Section title={`Vector icon library (${ICONS.length})`}>
      <div className="text-[10px] text-dim mb-1.5 leading-relaxed">Pick an icon — it becomes a real extruded 3D mesh (material, bevel, deformation, export all work).</div>
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search icons…" className="w-full bg-panel2 border border-line rounded px-2 py-1 text-[11px] outline-none focus:border-accent mb-2" />
      <div className="grid grid-cols-5 gap-1.5">
        {list.map((ic) => (
          <button key={ic.id} onClick={() => onPick(ic.id)} title={ic.name} className="aspect-square rounded-md border border-line bg-panel2 hover:border-accent flex items-center justify-center text-fg/80 hover:text-accent"
            dangerouslySetInnerHTML={{ __html: iconSvg(ic, 20) }} />
        ))}
      </div>
      {!list.length && <div className="text-dim text-[11px] text-center py-3">No icon matches “{q}”.</div>}
    </Section>
  );
}
