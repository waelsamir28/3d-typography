import { useEffect, useMemo, useState } from 'react';
import { Bookmark, Image, LayoutTemplate, Layers3, Mountain, Palette, Plus, Search, Sparkles, Trash2, Wand2, Star, Loader2, Type } from 'lucide-react';
import { useStore } from '@/lib/store';
import { MATERIALS, SCENES, STYLES, STYLE_GROUPS, TEMPLATES, applyStyleToLayer, type StyleDef } from '@/lib/presets';
import { Btn, Toggle, lbl } from './ui';
import { cn } from '@/utils/cn';
import { renderStyleThumb } from '@/lib/bootstrap';
import { geminiPlan, localPlan, type Plan } from '@/lib/ai';
import { FONTS } from '@/lib/fonts';
import { BACKGROUNDS, BG_GROUPS, type BgDef } from '@/lib/backgrounds';
import type { BgSettings } from '@/lib/types';
import { drawBackground } from '@/lib/textures';
import { importFontFile, readFileAsDataURL } from '@/lib/actions';
import { useRef } from 'react';
import { merge } from '@/lib/types';

export type LeftTab = 'templates' | 'styles' | 'materials' | 'scenes' | 'backgrounds' | 'fonts' | 'ai';
const TABS: { id: LeftTab; label: string; icon: typeof Palette }[] = [
  { id: 'templates', label: 'Templates', icon: LayoutTemplate }, { id: 'styles', label: 'Styles', icon: Palette },
  { id: 'materials', label: 'Materials', icon: Layers3 }, { id: 'scenes', label: 'Scenes', icon: Mountain }, { id: 'backgrounds', label: 'BG', icon: Image }, { id: 'fonts', label: 'Fonts', icon: Type }, { id: 'ai', label: 'AI', icon: Sparkles },
];

export function LeftPanel({ tab, setTab }: { tab: LeftTab; setTab: (t: LeftTab) => void }) {
  return (
    <aside className="w-[292px] shrink-0 bg-panel border-r border-line flex flex-col min-h-0">
      <div className="flex border-b border-line shrink-0">
        {TABS.map((t) => (
          <button key={t.id} onClick={() => setTab(t.id)} title={t.label} className={cn('flex-1 py-2 flex flex-col items-center gap-0.5 text-[9px] border-b-2 transition-colors', tab === t.id ? 'border-accent text-accent bg-panel2/60' : 'border-transparent text-dim hover:text-fg')}>
            <t.icon size={14} />{t.label}
          </button>
        ))}
      </div>
      <div className="flex-1 overflow-auto p-2.5 min-h-0">
        {tab === 'templates' && <Templates />}
        {tab === 'styles' && <Styles />}
        {tab === 'materials' && <Materials />}
        {tab === 'scenes' && <Scenes />}
        {tab === 'backgrounds' && <Backgrounds />}
        {tab === 'fonts' && <Fonts />}
        {tab === 'ai' && <AI />}
      </div>
    </aside>
  );
}

function BgThumbLive({ bg }: { bg: BgSettings }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current; if (!c) return;
    try {
      const src = drawBackground(bg, 240, 150, null);
      const ctx = c.getContext('2d'); if (ctx) { ctx.clearRect(0, 0, c.width, c.height); ctx.drawImage(src, 0, 0, c.width, c.height); }
    } catch { /* ignore */ }
  }, [bg]);
  return <canvas ref={ref} width={240} height={150} className="w-full h-full object-cover" />;
}

function Thumb({ id, className }: { id: string; className?: string }) {
  const t = useStore((s) => s.thumbs[id]);
  return t ? <img src={t} alt="" draggable={false} className={cn('w-full h-full object-cover', className)} /> : <div className="w-full h-full flex items-center justify-center bg-panel2"><Loader2 size={14} className="animate-spin text-dim" /></div>;
}

function BgCard({ def, active, onClick }: { def: BgDef; active?: boolean; onClick: () => void }) {
  return (
    <button onClick={onClick} className={cn('card-hover w-full rounded-lg border bg-panel2 overflow-hidden text-left', active ? 'border-accent shadow-[0_0_0_1px_var(--accent)]' : 'border-line')}>
      <div className="aspect-[240/150] bg-black"><BgThumbLive bg={def.bg} /></div>
      <div className="px-2 py-1.5"><div className="text-[9.5px] text-accent tracking-widest">{String(BACKGROUNDS.indexOf(def) + 1).padStart(2, '0')}</div><div className="text-[11px] font-semibold leading-tight truncate">{def.name}</div></div>
    </button>
  );
}

function Card({ id, title, sub, active, onClick, onDelete }: { id: string; title: string; sub?: string; active?: boolean; onClick: () => void; onDelete?: () => void }) {
  return (
    <div className="relative group">
      <button onClick={onClick} className={cn('card-hover w-full rounded-lg border bg-panel2 overflow-hidden text-left', active ? 'border-accent shadow-[0_0_0_1px_var(--accent)]' : 'border-line')}>
        <div className="aspect-[240/150] bg-black"><Thumb id={id} /></div>
        <div className="px-2 py-1.5">{sub && <div className="text-[9.5px] text-accent tracking-widest">{sub}</div>}<div className="text-[11px] font-semibold leading-tight truncate">{title}</div></div>
      </button>
      {onDelete && <button onClick={onDelete} className="absolute top-1 right-1 w-5 h-5 rounded bg-black/70 text-red-300 opacity-0 group-hover:opacity-100 flex items-center justify-center"><Trash2 size={11} /></button>}
    </div>
  );
}

function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <div className="relative mb-2">
      <Search size={12} className="absolute left-2 top-1/2 -translate-y-1/2 text-dim" />
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="w-full bg-panel2 border border-line rounded-md pl-7 pr-2 py-1.5 text-[11.5px] outline-none focus:border-accent" />
    </div>
  );
}

function Templates() {
  const applyStyle = useStore((s) => s.applyStyle);
  const showTemplateScene = useStore((s) => s.showTemplateScene);
  const tl = useStore((s) => s.targetLayer());
  const [withScene, setWithScene] = useState(showTemplateScene);
  const [q, setQ] = useState('');
  const list = TEMPLATES.filter((t) => !q.trim() || (t.name + ' ' + (t.desc ?? '')).toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <>
      <div className="text-[11px] text-dim mb-2 leading-relaxed"><b className="text-accent">{TEMPLATES.length} templates</b> applied live to the selected text / logo — the words, fonts and layers stay editable.</div>
      <Toggle label="Also apply template lighting & scene" value={withScene} onChange={setWithScene} />
      <SearchBox value={q} onChange={setQ} placeholder={`Search ${TEMPLATES.length} templates…`} />
      <div className="grid grid-cols-2 gap-2">
        {list.map((t) => <Card key={t.id} id={t.id} sub={String(TEMPLATES.indexOf(t) + 1).padStart(2, '0')} title={t.name} active={tl?.styleId === t.id} onClick={() => applyStyle(t, withScene)} />)}
      </div>
      {!list.length && <div className="text-dim text-[11px] text-center py-4">No template matches “{q}”.</div>}
    </>
  );
}

function Styles() {
  const s = useStore();
  const [group, setGroup] = useState<string>('Metallic');
  const [name, setName] = useState(''); const [inc, setInc] = useState(true);
  const groups = [...STYLE_GROUPS, 'My Styles'];
  const list: StyleDef[] = group === 'My Styles' ? s.userStyles : STYLES.filter((x) => x.group === group);
  const tl = s.targetLayer();
  const save = () => {
    if (!name.trim()) { s.notify('Enter a style name', 'err'); return; }
    s.saveUserStyle(name.trim(), inc);
    const st = useStore.getState().userStyles.at(-1)!;
    try { useStore.getState().setThumb(st.id, renderStyleThumb(st)); } catch { /* ignore */ }
    setName(''); setGroup('My Styles');
  };
  return (
    <>
      <div className="flex flex-wrap gap-1 mb-2.5">
        {groups.map((g) => <button key={g} onClick={() => setGroup(g)} className={cn('px-2 py-1 rounded-full text-[10.5px] border', group === g ? 'bg-accent text-onaccent border-accent font-semibold' : 'border-line text-dim hover:text-fg')}>{g}</button>)}
      </div>
      <div className="grid grid-cols-2 gap-2">
        {list.map((st) => <Card key={st.id} id={st.id} title={st.name} active={tl?.styleId === st.id} onClick={() => s.applyStyle(st)} onDelete={group === 'My Styles' ? () => s.deleteUserStyle(st.id) : undefined} />)}
      </div>
      {group === 'My Styles' && !list.length && <div className="text-dim text-[11px] text-center py-4">No saved styles yet.</div>}
      <div className="mt-3 p-2.5 rounded-lg border border-line bg-panel2/60">
        <div className={lbl + ' mb-1.5 flex items-center gap-1'}><Bookmark size={11} />Save current look as style</div>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Style name…" className="w-full bg-panel border border-line rounded px-2 py-1 text-[11.5px] outline-none focus:border-accent mb-2" />
        <Toggle label="Include lighting / scene" value={inc} onChange={setInc} />
        <Btn variant="solid" onClick={save} className="w-full">Add to library</Btn>
      </div>
    </>
  );
}

function Materials() {
  const s = useStore();
  const tl = s.targetLayer();
  const [q, setQ] = useState('');
  const [name, setName] = useState('');
  const imgIn = useRef<HTMLInputElement>(null);
  const fromImage = async (f: File | undefined) => {
    if (!f) return;
    if (!f.type.startsWith('image/')) { s.notify('Choose an image file (PNG / JPG / WebP)', 'err'); return; }
    const url = await readFileAsDataURL(f);
    s.saveUserMaterialImage(name.trim() || f.name.replace(/\.[^.]+$/, '') || 'Image material', url);
    setName('');
  };
  const filter = (list: typeof MATERIALS) => list.filter((m) => !q.trim() || (m.name + ' ' + (m.mat.texture ?? '')).toLowerCase().includes(q.trim().toLowerCase()));
  const builtin = filter(MATERIALS), mine = filter(s.userMaterials);
  const save = () => { const n = name.trim(); if (!n) { s.notify('Type a name for your material', 'err'); return; } s.saveUserMaterial(n); setName(''); };
  const row = (m: (typeof MATERIALS)[number], mineRow?: boolean) => {
    const c = m.mat;
    const on = tl && ((m.mat.texture && m.mat.texture !== 'none' && tl.mat.texture === m.mat.texture) || ((!m.mat.texture || m.mat.texture === 'none') && tl.mat.faceColor === m.mat.faceColor && tl.mat.metalness === m.mat.metalness));
    return (
      <button key={m.id} onClick={() => s.applyMaterial(m)} className={cn('card-hover flex items-center gap-3 p-2 rounded-lg border bg-panel2 text-left relative', on ? 'border-accent' : 'border-line')}>
        <span className="w-11 h-11 rounded-full shrink-0 border border-black/40" style={{ background: `radial-gradient(circle at 32% 28%, ${c.rimColor ?? '#fff'}, ${c.faceColor ?? '#888'} 45%, ${c.sideColor ?? '#222'})`, boxShadow: 'inset 0 -6px 10px rgba(0,0,0,.45)' }} />
        <span className="min-w-0"><span className="block text-[12px] font-semibold truncate">{m.name}</span><span className="block text-[10px] text-dim">M {c.metalness ?? 0} · R {c.roughness} · {c.texture && c.texture !== 'none' ? c.texture : 'smooth'}</span></span>
        {mineRow && <span onClick={(e) => { e.stopPropagation(); s.deleteUserMaterial(m.id); }} className="absolute top-1.5 right-1.5 text-dim hover:text-red-400"><Trash2 size={11} /></span>}
      </button>
    );
  };
  return (
    <>
      <div className="text-[11px] text-dim mb-2 leading-relaxed"><b className="text-accent">{MATERIALS.length} built-in materials</b> (procedural normal / roughness maps) + your own saved materials. Fine-tune everything in the <b className="text-fg">Material</b> panel.</div>
      <SearchBox value={q} onChange={setQ} placeholder={`Search ${MATERIALS.length} materials…`} />
      <div className="mb-2 p-2 rounded-lg border border-accent/40 bg-panel2/70">
        <div className={lbl + ' mb-1.5 flex items-center gap-1'}><Plus size={11} />Add material — save the selected layer's material</div>
        <div className="flex gap-1.5">
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="My material name…" className="flex-1 min-w-0 bg-panel border border-line rounded px-2 py-1 text-[11.5px] outline-none focus:border-accent" />
          <Btn variant="solid" onClick={save}>Add</Btn>
        </div>
        <input ref={imgIn} type="file" accept="image/*" className="hidden" onChange={(e) => { void fromImage(e.target.files?.[0]); e.target.value = ''; }} />
        <Btn variant="outline" className="w-full mt-1.5" onClick={() => imgIn.current?.click()}><Plus size={12} />Add material from image…</Btn>
      </div>
      {!!mine.length && <>
        <div className={lbl + ' mb-1.5'}>My materials ({s.userMaterials.length})</div>
        <div className="grid grid-cols-1 gap-1.5 mb-3">{mine.map((m) => row(m, true))}</div>
      </>}
      <div className={lbl + ' mb-1.5'}>Built-in ({MATERIALS.length})</div>
      <div className="grid grid-cols-1 gap-1.5">{builtin.map((m) => row(m))}</div>
      {!builtin.length && <div className="text-dim text-[11px] text-center py-4">No material matches “{q}”.</div>}
    </>
  );
}

function Scenes() {
  const s = useStore(); const [name, setName] = useState(''); const [q, setQ] = useState('');
  const list = SCENES.filter((sc) => !q.trim() || sc.name.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <>
      <div className="text-[11px] text-dim mb-2"><b className="text-accent">{SCENES.length} scenes</b>: background, floor, reflections, lighting rig & effects in one click.</div>
      <SearchBox value={q} onChange={setQ} placeholder={`Search ${SCENES.length} scenes…`} />
      <div className="grid grid-cols-2 gap-2">
        {list.map((sc) => <Card key={sc.id} id={'scene:' + sc.id} sub={String(SCENES.indexOf(sc) + 1).padStart(2, '0')} title={sc.name} active={s.project.scene.name === sc.scene.name} onClick={() => s.applySceneDef(sc)} />)}
      </div>
      {!list.length && <div className="text-dim text-[11px] text-center py-4">No scene matches “{q}”.</div>}
      <div className={lbl + ' mt-4 mb-1.5 flex items-center gap-1'}><Star size={11} />Favourite scenes</div>
      <div className="grid grid-cols-1 gap-1.5">
        {s.favScenes.map((f) => (
          <div key={f.id} className="flex items-center gap-1 rounded-md border border-line bg-panel2">
            <button onClick={() => s.applySceneDef(f)} className="flex-1 text-left px-2.5 py-1.5 text-[11.5px] hover:text-accent truncate">★ {f.name}</button>
            <button onClick={() => s.deleteFavScene(f.id)} className="px-2 text-dim hover:text-red-400"><Trash2 size={12} /></button>
          </div>
        ))}
        {!s.favScenes.length && <div className="text-dim text-[11px]">Nothing saved yet.</div>}
      </div>
      <div className="flex gap-1.5 mt-2">
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Name this scene…" className="flex-1 min-w-0 bg-panel2 border border-line rounded px-2 py-1 text-[11.5px] outline-none focus:border-accent" />
        <Btn variant="outline" onClick={() => { s.saveFavScene(name.trim() || s.project.scene.name || 'My scene'); setName(''); }}>Save</Btn>
      </div>
    </>
  );
}

// ---------------- 50 backgrounds ----------------
function Backgrounds() {
  const apply = useStore((s) => s.applyBackgroundDef);
  const cur = useStore((s) => s.project.scene.bg);
  const [group, setGroup] = useState<string>('all');
  const [q, setQ] = useState('');
  const list = useMemo(() => BACKGROUNDS.filter((b) => (group === 'all' || b.group === group) && (!q.trim() || b.name.toLowerCase().includes(q.trim().toLowerCase()))), [group, q]);
  return (
    <>
      <div className="text-[11px] text-dim mb-2 leading-relaxed"><b className="text-accent">{BACKGROUNDS.length} backgrounds</b> — click to apply instantly. Fine-tune gradients, patterns and images in Scene → Background.</div>
      <SearchBox value={q} onChange={setQ} placeholder={`Search ${BACKGROUNDS.length} backgrounds…`} />
      <div className="flex flex-wrap gap-1 mb-2">
        {['all', ...BG_GROUPS].map((grp) => (
          <button key={grp} onClick={() => setGroup(grp)} className={cn('px-2 py-0.5 rounded-full text-[10px] border transition-colors', group === grp ? 'border-accent text-accent bg-panel2' : 'border-line text-dim hover:text-fg')}>{grp === 'all' ? 'All' : grp}</button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2">
        {list.map((b) => {
          const active = cur.type === b.bg.type && cur.color === b.bg.color && cur.color2 === b.bg.color2 && (cur.pattern ?? 'none') === (b.bg.pattern ?? 'none');
          return <BgCard key={b.id} def={b} active={active} onClick={() => apply(b)} />;
        })}
      </div>
      {!list.length && <div className="text-dim text-[11px] text-center py-4">No background matches “{q}”.</div>}
    </>
  );
}

// ---------------- fonts library (25 Arabic + 25 English = 50) ----------------
function Fonts() {
  const s = useStore();
  const tl = s.targetLayer();
  const file = useRef<HTMLInputElement>(null);
  const [lang, setLang] = useState<'ar' | 'en'>('ar');
  const [q, setQ] = useState('');
  const list = useMemo(() => FONTS.filter((f) => f.lang === lang && (!q.trim() || (f.name + ' ' + (f.nameAr ?? '') + ' ' + (f.style ?? '')).toLowerCase().includes(q.trim().toLowerCase()))), [lang, q]);
  const pick = (id: string) => {
    const t = s.targetLayer();
    if (!t) { s.notify('Add a text layer first', 'err'); return; }
    s.updateLayer(t.id, { text: { fontId: id } }, 'font');
    s.notify(`Font: ${FONTS.find((f) => f.id === id)?.name ?? id}`, 'ok');
  };
  const arCount = FONTS.filter((f) => f.lang === 'ar').length, enCount = FONTS.filter((f) => f.lang === 'en').length;
  return (
    <>
      <div className="text-[11px] text-dim mb-2 leading-relaxed"><b className="text-accent">{arCount} Arabic</b> + <b className="text-accent">{enCount} English</b> bundled fonts (offline, HarfBuzz shaping). Click a font to apply it to the selected text.</div>
      <div className="flex bg-panel2 border border-line rounded-md p-0.5 mb-2 gap-0.5">
        <button onClick={() => setLang('ar')} className={cn('flex-1 py-1 rounded text-[11px]', lang === 'ar' ? 'bg-accent text-onaccent font-semibold' : 'text-dim')}>عربي · Arabic ({arCount})</button>
        <button onClick={() => setLang('en')} className={cn('flex-1 py-1 rounded text-[11px]', lang === 'en' ? 'bg-accent text-onaccent font-semibold' : 'text-dim')}>English ({enCount})</button>
      </div>
      <SearchBox value={q} onChange={setQ} placeholder="Search fonts…" />
      <div className="grid grid-cols-2 gap-1.5">
        {list.map((f) => {
          const on = tl?.kind === 'text' && tl.text.fontId === f.id;
          return (
            <button key={f.id} onClick={() => pick(f.id)} title={f.style}
              className={cn('card-hover rounded-lg border bg-panel2 px-2 py-2 text-left', on ? 'border-accent shadow-[0_0_0_1px_var(--accent)]' : 'border-line')}>
              <div dir={f.lang === 'ar' ? 'rtl' : 'ltr'} className="text-[18px] leading-none truncate text-fg" style={{ fontFamily: `'${f.name}', 'Segoe UI', Tahoma, sans-serif` }}>{f.lang === 'ar' ? (f.nameAr ?? f.name) : f.name}</div>
              <div className="mt-1.5 flex items-center justify-between gap-1">
                <span className="text-[9.5px] text-dim truncate">{f.name}</span>
                {f.weights.length > 1 && <span className="text-[8.5px] text-accent/80 shrink-0">{f.weights.join('·')}</span>}
              </div>
            </button>
          );
        })}
      </div>
      {!list.length && <div className="text-dim text-[11px] text-center py-4">No font matches “{q}”.</div>}
      <div className="mt-3 p-2.5 rounded-lg border border-line bg-panel2/60">
        <div className={lbl + ' mb-1.5 flex items-center gap-1'}><Type size={11} />Import your own TTF / OTF / WOFF font</div>
        <input ref={file} type="file" accept=".ttf,.otf,.woff" className="hidden" onChange={(e) => { const fl = e.target.files?.[0]; if (fl) importFontFile(fl).catch((er) => useStore.getState().notify('Font import failed: ' + er, 'err')); e.target.value = ''; }} />
        <Btn variant="outline" className="w-full" onClick={() => file.current?.click()}><Plus size={12} />Add font to library</Btn>
      </div>
    </>
  );
}

const EXAMPLES = ['صمم عنوان ذهبي فاخر بإضاءة سينمائية', 'حول النص إلى كروم سائل', 'اجعل الحروف معدنية خشنة', 'أنشئ عنواناً ثلاثي الأبعاد لإعلان تخفيضات', 'صمم شعاراً بأسلوب الألعاب الإلكترونية', 'neon gaming logo with glowing edges', 'soft candy bubble letters'];

function AI() {
  const s = useStore();
  const [prompt, setPrompt] = useState(''); const [mode, setMode] = useState<'local' | 'cloud'>('local');
  const [key, setKey] = useState(localStorage.getItem('alg.geminiKey') ?? ''); const [model, setModel] = useState(localStorage.getItem('alg.geminiModel') ?? 'gemini-2.5-flash');
  const [busy, setBusy] = useState(false); const [plan, setPlan] = useState<Plan | null>(null); const [err, setErr] = useState('');

  const apply = (pl: Plan) => {
    const all = [...TEMPLATES, ...STYLES, ...s.userStyles];
    const base = all.find((x) => x.id === pl.base) ?? TEMPLATES[0];
    const t = s.targetLayer(); if (!t) { s.notify('Add a text layer first', 'err'); return; }
    const sc = SCENES.find((x) => x.id === pl.sceneId);
    s.commit((p) => ({
      ...p,
      layers: p.layers.map((l) => {
        if (l.id !== t.id) return l;
        let n = { ...applyStyleToLayer(l, base), styleId: base.id };
        n = { ...n, mat: merge(n.mat, pl.mat as unknown), geo: merge(n.geo, pl.geo as unknown), deform: merge(n.deform, pl.deform as unknown) };
        const text = { ...n.text }; if (pl.fontId && l.kind === 'text') { text.fontId = pl.fontId; text.weight = 700; } if (pl.text && l.kind === 'text') text.text = pl.text;
        return { ...n, text };
      }),
      scene: merge(merge(merge(p.scene, base.group === 'template' || base.withScene ? (base.scene as unknown) : {}), (sc?.scene ?? {}) as unknown), (pl.scene ?? {}) as unknown),
    }), 'ai');
    s.notify('Design generated — edit anything manually', 'ok');
  };

  const run = async () => {
    if (!prompt.trim()) return; setErr(''); setBusy(true);
    try {
      let pl: Plan;
      if (mode === 'cloud') {
        if (!navigator.onLine) throw new Error('No internet connection — use Smart Presets (offline).');
        if (!key.trim()) throw new Error('Enter your Gemini API key.');
        localStorage.setItem('alg.geminiKey', key.trim()); localStorage.setItem('alg.geminiModel', model);
        pl = await geminiPlan(prompt, key.trim(), model);
      } else pl = localPlan(prompt);
      setPlan(pl); apply(pl);
    } catch (e) { setErr(String((e as Error).message ?? e)); } finally { setBusy(false); }
  };

  return (
    <>
      <div className="flex bg-panel2 border border-line rounded-md p-0.5 mb-2.5 gap-0.5">
        {([['local', 'Smart Presets (offline)'], ['cloud', 'Gemini (online)']] as const).map(([m, n]) => <button key={m} onClick={() => setMode(m)} className={cn('flex-1 py-1 rounded text-[10.5px]', mode === m ? 'bg-accent text-onaccent font-semibold' : 'text-dim')}>{n}</button>)}
      </div>
      <div className="text-[10.5px] text-dim leading-relaxed mb-2 p-2 rounded-md bg-panel2/70 border border-line">
        {mode === 'local' ? <>🟢 <b className="text-fg">Local engine</b> — works with no internet. Understands Arabic & English keywords (gold, chrome, rough, neon, glass, candy, sale, gaming, cinematic…).</>
          : <>☁️ <b className="text-fg">Generative cloud assistant</b> — needs an <b>internet connection</b> and a <b>valid Google Gemini API key</b>. The key stays on this device only.</>}
      </div>
      {mode === 'cloud' && (
        <div className="mb-2 space-y-1.5">
          <input type="password" value={key} onChange={(e) => setKey(e.target.value)} placeholder="Gemini API key" className="w-full bg-panel2 border border-line rounded px-2 py-1 text-[11.5px] outline-none focus:border-accent" />
          <input value={model} onChange={(e) => setModel(e.target.value)} placeholder="model" className="w-full bg-panel2 border border-line rounded px-2 py-1 text-[11.5px] outline-none focus:border-accent" />
        </div>
      )}
      <textarea dir="auto" rows={3} value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder="صف التصميم الذي تريده… / Describe the design you want…  (put the wording in quotes: &quot;MEGA SALE&quot;)"
        className="w-full bg-panel2 border border-line rounded-md px-2.5 py-2 text-[12px] outline-none focus:border-accent resize-none" />
      <Btn variant="solid" onClick={run} disabled={busy || !prompt.trim()} className="w-full mt-2">{busy ? <Loader2 size={14} className="animate-spin" /> : <Wand2 size={14} />}Generate & apply to selected text</Btn>
      {err && <div className="mt-2 text-[11px] text-red-300 bg-red-950/40 border border-red-900/70 rounded p-2">{err}</div>}
      {plan && (
        <div className="mt-3 p-2.5 rounded-lg border border-accent/40 bg-panel2/70">
          <div className={lbl + ' mb-1'}>{plan.source === 'gemini' ? 'Gemini' : 'Smart Presets'} chose</div>
          <ul className="space-y-1 text-[11px] list-disc pl-4 text-fg/90">{plan.reasons.map((r, i) => <li key={i}>{r}</li>)}</ul>
          <div className="text-[10px] text-dim mt-2">Everything is editable: use Material / 3D / Lighting panels, or Ctrl+Z to undo.</div>
        </div>
      )}
      <div className={lbl + ' mt-4 mb-1.5'}>Try</div>
      <div className="flex flex-col gap-1">{EXAMPLES.map((e) => <button key={e} dir="auto" onClick={() => setPrompt(e)} className="text-left text-[11px] px-2 py-1.5 rounded border border-line text-dim hover:text-accent hover:border-accent">{e}</button>)}</div>
    </>
  );
}
