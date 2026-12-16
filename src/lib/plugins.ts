// Offline "plugins" — a simple JSON pack file that adds materials, logos (as vector icons) and light/FX effects.
// No code is downloaded or executed: a plugin is pure data. Format:
// { "format": "alg-plugin", "version": 1, "name": "My Pack", "author": "…", "materials": [{ name, mat }],
//   "icons": [{ name, viewBox: "0 0 16 16", d: ["M…"] }], "effects": [{ name, scene: { fx, lights, env } }] }
import type { DeepPartial, MatSettings, SceneSettings } from './types';
import { ICONS } from './icons';
import { clone } from './types';

export interface PluginMaterial { name: string; mat: Partial<MatSettings> }
export interface PluginIcon { name: string; viewBox?: string; d: string[] }
export interface PluginEffect { name: string; scene: DeepPartial<SceneSettings> }
export interface PluginPack {
  format: 'alg-plugin'; version: number; name: string; author?: string; desc?: string;
  materials?: PluginMaterial[]; icons?: PluginIcon[]; effects?: PluginEffect[];
}
export interface InstalledPlugin extends PluginPack { id: string; installedAt: number; count: { materials: number; icons: number; effects: number } }

const KEY = 'alg.plugins';
export const pluginIconId = (p: InstalledPlugin, i: number) => `pl-${p.id}-${i}`;

export function listPlugins(): InstalledPlugin[] {
  try { return JSON.parse(localStorage.getItem(KEY) || '[]') as InstalledPlugin[]; } catch { return []; }
}
function saveAll(list: InstalledPlugin[]) { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch { /* quota */ } }

const str = (v: unknown, max = 80) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
// sanitise a partial material: only numeric / colour / enum keys of MatSettings survive
const MAT_KEYS = ['faceColor', 'sideColor', 'rimColor', 'metalness', 'roughness', 'clearcoat', 'clearcoatRoughness', 'reflection', 'texture', 'textureScale', 'textureStrength', 'gradientOn', 'gradient', 'gradientAngle', 'sheen', 'sheenColor', 'sheenRoughness', 'anisotropy', 'anisotropyRotation', 'dispersion', 'iridescence', 'transmission', 'ior', 'emissive', 'emissiveIntensity', 'opacity', 'customNormal', 'customAlbedo'];
function cleanMat(m: unknown): Partial<MatSettings> {
  if (!isObj(m)) return {};
  const out: Record<string, unknown> = {};
  for (const k of MAT_KEYS) if (k in m) {
    const v = m[k];
    if (typeof v === 'number' && Number.isFinite(v)) out[k] = v;
    else if (typeof v === 'boolean' || v === null) out[k] = v;
    else if (typeof v === 'string') out[k] = v.slice(0, k === 'customNormal' || k === 'customAlbedo' ? 2_000_000 : 64);
  }
  return out as Partial<MatSettings>;
}

/** Parse a plugin JSON file. Throws a friendly Arabic/English error on bad input. */
export function parsePlugin(text: string): PluginPack {
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { throw new Error('ملف الإضافة ليس JSON صالحاً — Plugin file is not valid JSON.'); }
  if (!isObj(raw)) throw new Error('ملف الإضافة فارغ أو غير صالح — Plugin file is empty or invalid.');
  if (raw.format !== 'alg-plugin') throw new Error('نوع الملف غير مدعوم — Not an ALGAMMAL plugin (expected "format": "alg-plugin").');
  if (Number(raw.version) > 1) throw new Error('الإضافة تحتاج إصداراً أحدث من البرنامج — Plugin requires a newer app version.');
  const name = str(raw.name, 60) || 'Untitled plugin';
  const materials: PluginMaterial[] = Array.isArray(raw.materials)
    ? raw.materials.filter(isObj).slice(0, 100).map((m, i) => ({ name: str(m.name, 50) || `Material ${i + 1}`, mat: cleanMat(m.mat) })).filter((m) => Object.keys(m.mat).length > 0)
    : [];
  const icons: PluginIcon[] = Array.isArray(raw.icons)
    ? raw.icons.filter(isObj).slice(0, 200).map((ic, i) => ({
      name: str(ic.name, 50) || `Icon ${i + 1}`,
      viewBox: typeof ic.viewBox === 'string' ? ic.viewBox.replace(/[^0-9.\s-]/g, '').slice(0, 30) || '0 0 16 16' : '0 0 16 16',
      d: (Array.isArray(ic.d) ? ic.d : typeof ic.d === 'string' ? [ic.d] : []).filter((x): x is string => typeof x === 'string').slice(0, 40).map((x) => x.slice(0, 60_000)),
    })).filter((ic) => ic.d.length > 0)
    : [];
  const effects: PluginEffect[] = Array.isArray(raw.effects)
    ? raw.effects.filter(isObj).slice(0, 100).map((e, i) => ({ name: str(e.name, 50) || `Effect ${i + 1}`, scene: (isObj(e.scene) ? e.scene : {}) as DeepPartial<SceneSettings> })).filter((e) => Object.keys(e.scene).length > 0)
    : [];
  return { format: 'alg-plugin', version: 1, name, author: str(raw.author, 60), desc: str(raw.desc, 240), materials, icons, effects };
}

export function installPlugin(pack: PluginPack): InstalledPlugin {
  const list = listPlugins();
  const id = 'p' + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36);
  const p: InstalledPlugin = { ...pack, id, installedAt: Date.now(), count: { materials: pack.materials?.length ?? 0, icons: pack.icons?.length ?? 0, effects: pack.effects?.length ?? 0 } };
  const next = [...list.filter((x) => x.name !== pack.name), p];
  saveAll(next);
  // register plugin icons in the global icon registry so they behave exactly like the built-in icons
  (pack.icons ?? []).forEach((ic, i) => {
    if (!ICONS.some((x) => x.id === pluginIconId(p, i))) ICONS.push({ id: pluginIconId(p, i), name: ic.name, viewBox: ic.viewBox || '0 0 16 16', d: ic.d });
  });
  return p;
}

export function uninstallPlugin(id: string) {
  const list = listPlugins(); const p = list.find((x) => x.id === id);
  if (p) (p.icons ?? []).forEach((_, i) => { const k = ICONS.findIndex((x) => x.id === pluginIconId(p, i)); if (k >= 0) ICONS.splice(k, 1); });
  saveAll(list.filter((x) => x.id !== id));
}

/** Re-register every installed plugin's icons into the in-memory ICONS registry (called at start-up). */
export function bootPlugins() {
  for (const p of listPlugins()) (p.icons ?? []).forEach((ic, i) => {
    if (!ICONS.some((x) => x.id === pluginIconId(p, i))) ICONS.push({ id: pluginIconId(p, i), name: ic.name, viewBox: ic.viewBox || '0 0 16 16', d: ic.d });
  });
}

/** A ready-to-edit sample plugin (offered in the Plugins dialog as "Save template"). */
export function samplePlugin(): PluginPack {
  return {
    format: 'alg-plugin', version: 1, name: 'Sample Pack', author: 'ALGAMMAL', desc: 'One material, one vector icon and one lighting effect — edit this file and load it back.',
    materials: [{ name: 'Rose Gold', mat: { faceColor: '#f4b6b0', sideColor: '#c27a74', rimColor: '#ffe3df', metalness: 1, roughness: 0.18, clearcoat: 0.4, reflection: 1.8 } }],
    icons: [{ name: 'Star 4', viewBox: '0 0 16 16', d: ['M8 1l1.8 4.6L15 8l-5.2 2.4L8 15l-1.8-4.6L1 8l5.2-2.4z'] }],
    effects: [{ name: 'Golden Hour', scene: { env: 'warm', exposure: 1.08, fx: { bloom: { on: true, strength: 0.38, radius: 0.65, threshold: 0.82 }, ao: { on: true, intensity: 0.55 } } as DeepPartial<SceneSettings['fx']> } }],
  };
}
export const pluginJSON = (p: PluginPack) => JSON.stringify(p, null, 2);
export const clonePack = (p: PluginPack) => clone(p);
