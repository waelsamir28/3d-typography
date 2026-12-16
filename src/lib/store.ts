import { create } from 'zustand';
import type { DeepPartial, Layer, LayerKind, ProjectData, SceneSettings } from './types';
import { clone, defaultMat, merge, newLayer, uid } from './types';
import { applyMaterialDef, applyStyleToLayer, makeDefaultProject, type MaterialDef, type SceneDef, type StyleDef } from './presets';
import type { Tool } from './engine';
import type { LicenseStatus } from './license';
import type { BgDef } from './backgrounds';
import type { PluginEffect, PluginPack } from './plugins';
import { installPlugin, uninstallPlugin } from './plugins';

export type ThemeId = 'midnight' | 'titanium' | 'royal' | 'arctic' | 'cyber' | 'graphite';
export const THEMES: { id: ThemeId; num: string; name: string; sw: [string, string, string] }[] = [
  { id: 'midnight', num: '01', name: 'Midnight Black', sw: ['#07070a', '#15151c', '#d4af37'] },
  { id: 'titanium', num: '02', name: 'Dark Titanium', sw: ['#10141a', '#1f262e', '#6aa3d8'] },
  { id: 'royal', num: '03', name: 'Royal Gold', sw: ['#0b0905', '#1d170d', '#f0b90b'] },
  { id: 'arctic', num: '04', name: 'Arctic Silver', sw: ['#e6eaef', '#ffffff', '#7b8794'] },
  { id: 'cyber', num: '05', name: 'Cyber Neon', sw: ['#05030f', '#130c33', '#00e5ff'] },
  { id: 'graphite', num: '06', name: 'Graphite Studio', sw: ['#121212', '#252526', '#cd8f55'] },
];

export type SysId = 'sys:lighting' | 'sys:shadow' | 'sys:background';
export type Modal = 'none' | 'activate' | 'export' | 'projects' | 'themes' | 'about' | 'plugins';
export interface Toast { id: number; text: string; kind: 'ok' | 'err' | 'info' }

const MAX_HISTORY = 80;
let lastKey = ''; let lastT = 0;
const load = <T,>(k: string, d: T): T => { try { const v = localStorage.getItem(k); return v ? (JSON.parse(v) as T) : d; } catch { return d; } };
const save = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* quota */ } };

interface Store {
  project: ProjectData; selectedId: string | null;
  past: ProjectData[]; future: ProjectData[]; saved: boolean;
  theme: ThemeId; tool: Tool; grid: boolean; autoRotate: boolean; showTemplateScene: boolean;
  modal: Modal; toast: Toast | null; license: LicenseStatus; stats: { fps: number; tris: number; draws: number };
  userStyles: StyleDef[]; userMaterials: MaterialDef[]; favScenes: SceneDef[]; thumbs: Record<string, string>; ready: boolean;
  fontTick: number;
  // actions
  commit: (fn: (p: ProjectData) => ProjectData, key?: string) => void;
  setProject: (p: ProjectData) => void;
  select: (id: string | null) => void;
  updateLayer: (id: string, patch: DeepPartial<Layer>, key?: string) => void;
  updateScene: (patch: DeepPartial<SceneSettings>, key?: string) => void;
  addLayer: (kind: LayerKind, over?: DeepPartial<Layer>) => void;
  removeLayer: (id: string) => void;
  duplicateLayer: (id: string) => void;
  moveLayer: (id: string, dir: 1 | -1) => void;
  targetLayer: () => Layer | undefined;
  applyStyle: (s: StyleDef, withScene?: boolean) => void;
  applyMaterial: (m: MaterialDef) => void;
  applySceneDef: (s: SceneDef) => void;
  applyBackgroundDef: (b: BgDef) => void;
  saveUserStyle: (name: string, includeScene: boolean) => void;
  deleteUserStyle: (id: string) => void;
  saveUserMaterial: (name: string) => void;
  saveUserMaterialImage: (name: string, dataUrl: string) => void;
  deleteUserMaterial: (id: string) => void;
  saveFavScene: (name: string) => void;
  deleteFavScene: (id: string) => void;
  undo: () => void; redo: () => void;
  setTheme: (t: ThemeId) => void; nextTheme: () => void;
  setTool: (t: Tool) => void; setGrid: (v: boolean) => void; setAutoRotate: (v: boolean) => void;
  setModal: (m: Modal) => void; notify: (text: string, kind?: Toast['kind']) => void;
  setLicense: (l: LicenseStatus) => void; setStats: (s: Store['stats']) => void;
  pluginTick: number; bumpPlugins: () => void;
  installPluginPack: (pack: PluginPack) => import('./plugins').InstalledPlugin;
  removePluginPack: (id: string) => void;
  applyPluginEffect: (eff: PluginEffect) => void;
  setThumb: (id: string, url: string) => void; setReady: () => void; markSaved: () => void; bumpFonts: () => void;
}

const isGeo = (l: Layer) => l.kind === 'text' || l.kind === 'shape' || l.kind === 'object' || l.kind === 'logo';

const initial = makeDefaultProject();
export const useStore = create<Store>((set, get) => ({
  project: initial, selectedId: initial.layers[0].id, past: [], future: [], saved: true,
  theme: (localStorage.getItem('alg.theme') as ThemeId) || 'midnight', tool: 'orbit', grid: false, autoRotate: false, showTemplateScene: true,
  modal: 'none', toast: null, license: { state: 'none', message: '' }, stats: { fps: 0, tris: 0, draws: 0 },
  userStyles: load<StyleDef[]>('alg.userStyles', []), userMaterials: load<MaterialDef[]>('alg.userMaterials', []), favScenes: load<SceneDef[]>('alg.favScenes', []), thumbs: {}, ready: false, fontTick: 0,

  commit: (fn, key) => {
    const cur = get().project; const next = fn(cur); if (next === cur) return;
    const now = Date.now(); const coalesce = !!key && key === lastKey && now - lastT < 700;
    lastKey = key ?? ''; lastT = now;
    set({ project: next, past: coalesce ? get().past : [...get().past, cur].slice(-MAX_HISTORY), future: [], saved: false });
  },
  setProject: (p) => { lastKey = ''; set({ project: p, selectedId: p.layers.find((l) => l.kind === 'text')?.id ?? p.layers[0]?.id ?? null, past: [], future: [], saved: true }); },
  select: (id) => set({ selectedId: id }),
  updateLayer: (id, patch, key) => get().commit((p) => ({ ...p, layers: p.layers.map((l) => (l.id === id ? merge(l, patch) : l)) }), key ?? `L${id}${Object.keys(patch).join()}`),
  updateScene: (patch, key) => get().commit((p) => ({ ...p, scene: merge(p.scene, patch) }), key ?? 'scene' + JSON.stringify(Object.keys(patch))),
  addLayer: (kind, over) => {
    const n = get().project.layers.filter((l) => l.kind === kind).length + 1;
    const base: DeepPartial<Layer> = kind === 'text' ? { name: `Text ${n}`, text: { text: 'NEW TEXT', size: 1 }, pos: [0, -2, 0] }
      : kind === 'object' ? { name: `3D Object ${n}`, pos: [3.5, 0.5, 0], scale: [0.8, 0.8, 0.8] }
      : kind === 'shape' ? { name: `Shape ${n}`, pos: [0, 0, -0.8], scale: [3, 3, 1] }
      : kind === 'logo' ? { name: `Logo ${n}`, pos: [0, 0, 0.4], text: { size: 1.2 } }
      : kind === 'decoration' ? { name: `Decoration ${n}`, pos: [0, 0.5, 1.5] }
      : { name: `Light ${n}`, pos: [-3, 3, 4] };
    const l = newLayer(kind, merge(base, over ?? {}));
    if (kind === 'text') { const t = get().targetLayer(); if (t && t.kind === 'text') { l.mat = clone(t.mat); l.geo = clone(t.geo); l.deform = clone(t.deform); l.text.fontId = t.text.fontId; l.rot = [...t.rot]; } }
    if (kind === 'shape') { l.geo.depth = 0.25; }
    get().commit((p) => ({ ...p, layers: [...p.layers, l] })); set({ selectedId: l.id });
  },
  removeLayer: (id) => {
    get().commit((p) => ({ ...p, layers: p.layers.filter((l) => l.id !== id) }));
    if (get().selectedId === id) set({ selectedId: get().project.layers[get().project.layers.length - 1]?.id ?? null });
  },
  duplicateLayer: (id) => {
    const src = get().project.layers.find((l) => l.id === id); if (!src) return;
    const c: Layer = { ...clone(src), id: uid(), name: src.name + ' copy', pos: [src.pos[0] + 0.4, src.pos[1] - 0.4, src.pos[2]], locked: false };
    get().commit((p) => { const i = p.layers.findIndex((l) => l.id === id); const ls = [...p.layers]; ls.splice(i + 1, 0, c); return { ...p, layers: ls }; }); set({ selectedId: c.id });
  },
  moveLayer: (id, dir) => get().commit((p) => {
    const i = p.layers.findIndex((l) => l.id === id), j = i + dir; if (i < 0 || j < 0 || j >= p.layers.length) return p;
    const ls = [...p.layers]; [ls[i], ls[j]] = [ls[j], ls[i]]; return { ...p, layers: ls };
  }),
  targetLayer: () => {
    const { project, selectedId } = get();
    const sel = project.layers.find((l) => l.id === selectedId);
    return sel && isGeo(sel) ? sel : project.layers.find((l) => l.kind === 'text') ?? project.layers.find(isGeo);
  },
  applyStyle: (s, withScene) => {
    const t = get().targetLayer(); if (!t) { get().notify('Select a text layer first', 'err'); return; }
    if (t.locked) { get().notify('Layer is locked', 'err'); return; }
    get().commit((p) => ({
      ...p, layers: p.layers.map((l) => (l.id === t.id ? { ...applyStyleToLayer(l, s), styleId: s.id } : l)),
      scene: (withScene ?? s.withScene) && s.scene ? merge(p.scene, s.scene as unknown) : p.scene,
    }), 'style');
    get().notify(`${s.name} applied to "${t.name}"`, 'ok');
  },
  applyMaterial: (m) => {
    const t = get().targetLayer(); if (!t) return;
    get().commit((p) => ({ ...p, layers: p.layers.map((l) => (l.id === t.id ? applyMaterialDef(l, m.mat) : l)) }), 'matdef');
    get().notify(`${m.name} material applied`, 'ok');
  },
  applySceneDef: (s) => {
    get().commit((p) => ({ ...p, scene: merge(p.scene, s.scene as unknown) }), 'scenedef');
    get().notify(`Scene: ${s.scene.name ?? ''}`, 'ok');
  },
  applyBackgroundDef: (b) => {
    get().commit((p) => ({ ...p, scene: { ...p.scene, bg: { ...b.bg }, bgVisible: true } }), 'bgdef');
    get().notify(`Background: ${b.name}`, 'ok');
  },
  saveUserStyle: (name, includeScene) => {
    const t = get().targetLayer(); if (!t) return;
    const sc = get().project.scene;
    const st: StyleDef = {
      id: 'user-' + uid(), name, group: 'My Styles', mat: clone(t.mat), geo: clone(t.geo), deform: clone(t.deform),
      scene: includeScene ? clone({ env: sc.env, exposure: sc.exposure, envIntensity: sc.envIntensity, lights: sc.lights, fx: sc.fx, floor: sc.floor, bg: sc.bg, shadow: sc.shadow, decor: sc.decor, decorColor: sc.decorColor, decorColor2: sc.decorColor2 }) : undefined,
      withScene: includeScene,
    };
    const list = [...get().userStyles, st]; save('alg.userStyles', list); set({ userStyles: list }); get().notify(`Style "${name}" saved to library`, 'ok');
  },
  deleteUserStyle: (id) => { const list = get().userStyles.filter((s) => s.id !== id); save('alg.userStyles', list); set({ userStyles: list }); },
  saveUserMaterial: (name) => {
    const t = get().targetLayer(); if (!t) { get().notify('Select a text / logo layer first', 'err'); return; }
    const m: MaterialDef = { id: 'usermat-' + uid(), name, mat: clone(t.mat) };
    const list = [...get().userMaterials, m]; save('alg.userMaterials', list); set({ userMaterials: list });
    get().notify(`Material "${name}" saved to your library`, 'ok');
  },
  saveUserMaterialImage: (name, dataUrl) => {
    const m: MaterialDef = {
      id: 'usermat-' + uid(), name,
      mat: { ...clone(defaultMat()), texture: 'none', customAlbedo: dataUrl, faceColor: '#ffffff', sideColor: '#d8d8d8', rimColor: '#ffffff', metalness: 0.0, roughness: 0.55, clearcoat: 0.2 },
    };
    const list = [...get().userMaterials, m]; save('alg.userMaterials', list); set({ userMaterials: list });
    const t = get().targetLayer();
    if (t) get().commit((p) => ({ ...p, layers: p.layers.map((l) => (l.id === t.id ? { ...l, mat: { ...merge(defaultMat(), m.mat) } } : l)) }), 'usermat');
    get().notify(`Material "${name}" created from image${t ? ' and applied' : ''}`, 'ok');
  },
  deleteUserMaterial: (id) => { const list = get().userMaterials.filter((m) => m.id !== id); save('alg.userMaterials', list); set({ userMaterials: list }); },
  installPluginPack: (pack) => {
    const p = installPlugin(pack);
    const mats: MaterialDef[] = (p.materials ?? []).map((m, i) => ({ id: `plug-${p.id}-${i}`, name: `${m.name} · ${p.name}`, mat: m.mat }));
    const list = [...get().userMaterials.filter((x) => !x.id.startsWith(`plug-${p.id}-`)), ...mats]; save('alg.userMaterials', list); set({ userMaterials: list });
    get().bumpPlugins(); get().notify(`تم تثبيت الإضافة "${p.name}" — ${p.count.materials} materials · ${p.count.icons} icons · ${p.count.effects} effects`, 'ok');
    return p;
  },
  removePluginPack: (id) => {
    uninstallPlugin(id);
    const list = get().userMaterials.filter((x) => !x.id.startsWith(`plug-${id}-`)); save('alg.userMaterials', list); set({ userMaterials: list });
    get().bumpPlugins(); get().notify('تم حذف الإضافة — Plugin removed', 'ok');
  },
  applyPluginEffect: (eff) => {
    get().updateScene(eff.scene as DeepPartial<SceneSettings>, 'plugfx'); get().notify(`تم تطبيق التأثير "${eff.name}"`, 'ok');
  },
  saveFavScene: (name) => {
    const sc = clone(get().project.scene); sc.name = name;
    const list = [...get().favScenes, { id: 'fav-' + uid(), name, scene: sc as unknown as DeepPartial<SceneSettings> }];
    save('alg.favScenes', list); set({ favScenes: list }); get().notify(`Scene "${name}" added to favourites`, 'ok');
  },
  deleteFavScene: (id) => { const list = get().favScenes.filter((s) => s.id !== id); save('alg.favScenes', list); set({ favScenes: list }); },
  undo: () => { const { past, project, future } = get(); if (!past.length) return; lastKey = ''; set({ project: past[past.length - 1], past: past.slice(0, -1), future: [project, ...future], saved: false }); },
  redo: () => { const { past, project, future } = get(); if (!future.length) return; lastKey = ''; set({ project: future[0], future: future.slice(1), past: [...past, project], saved: false }); },
  setTheme: (t) => { localStorage.setItem('alg.theme', t); document.documentElement.dataset.theme = t; set({ theme: t }); },
  nextTheme: () => { const i = THEMES.findIndex((t) => t.id === get().theme); get().setTheme(THEMES[(i + 1) % THEMES.length].id); },
  setTool: (tool) => set({ tool }), setGrid: (grid) => set({ grid }), setAutoRotate: (autoRotate) => set({ autoRotate }),
  setModal: (modal) => set({ modal }),
  notify: (text, kind = 'info') => { const id = Date.now(); set({ toast: { id, text, kind } }); setTimeout(() => { if (get().toast?.id === id) set({ toast: null }); }, 3200); },
  setLicense: (license) => set({ license }), setStats: (stats) => set({ stats }),
  pluginTick: 0, bumpPlugins: () => set((st) => ({ pluginTick: st.pluginTick + 1 })),
  setThumb: (id, url) => set((s) => ({ thumbs: { ...s.thumbs, [id]: url } })),
  setReady: () => set({ ready: true }), markSaved: () => set({ saved: true }), bumpFonts: () => set((s) => ({ fontTick: s.fontTick + 1 })),
}));
