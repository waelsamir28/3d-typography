// Real start-up pipeline: engine init → fonts → procedural materials → 3D-rendered thumbnails → workspace
import { Engine } from './engine';
import { ensureFont } from './fonts';
import { PATTERN_IDS, getPattern, marbleTexture, concreteTexture } from './textures';
import { SCENES, STYLES, TEMPLATES, applyStyleToLayer, type StyleDef } from './presets';
import type { ProjectData } from './types';
import { defaultCamera, defaultScene, merge, newLayer } from './types';
import { loadStatus } from './license';
import { useStore } from './store';

export let engine: Engine;
export let thumbEngine: Engine;
export const THUMB_W = 240, THUMB_H = 150;

export function webglSupported(): boolean {
  try { const c = document.createElement('canvas'); return !!c.getContext('webgl2'); } catch { return false; }
}

const STUDIO = { name: 'Thumb', bg: { type: 'gradient' as const, color: '#30333b', color2: '#0b0c10', angle: 90 }, env: 'studio' as const, floor: { type: 'glossy' as const, color: '#0b0c10', reflect: 0.4, roughness: 0.12 } };

export function thumbProject(style: StyleDef, text = 'ALG 3D'): ProjectData {
  let l = newLayer('text', { text: { text, fontId: 'anton', size: 1.45 }, rot: [7, -15, 0] });
  l = applyStyleToLayer(l, style);
  const scene = merge(defaultScene(), (style.scene ?? STUDIO) as unknown);
  if (!style.scene || !style.withScene) { scene.bg = { ...scene.bg, ...STUDIO.bg }; scene.env = style.scene?.env ?? 'studio'; scene.floor = { ...scene.floor, ...STUDIO.floor }; }
  scene.shadow.on = false; scene.fx.sweep.on = false; scene.bgVisible = true; scene.decor = 'none'; scene.floor = { ...scene.floor, type: 'none' };
  if (scene.bg.type === 'transparent') scene.bg = { ...scene.bg, ...STUDIO.bg, type: 'gradient' };
  return { app: 'ALGAMMAL-3D-DESIGN-STUDIO', version: 1, name: 'thumb', layers: [l], scene, camera: defaultCamera(), customFonts: [] };
}

export function sceneThumb(def: (typeof SCENES)[number]): string {
  let l = newLayer('text', { text: { text: 'ALG 3D', fontId: 'anton', size: 1.45 }, rot: [7, -15, 0] });
  l = applyStyleToLayer(l, TEMPLATES[0]);
  const scene = merge(defaultScene(), def.scene as unknown);
  scene.shadow.on = false; scene.fx.sweep.on = false; scene.bgVisible = true;
  if (scene.bg.type === 'transparent') scene.bg = { ...scene.bg, type: 'gradient', color: '#e5e7eb', color2: '#9ca3af' };
  const p: ProjectData = { app: 'ALGAMMAL-3D-DESIGN-STUDIO', version: 1, name: 'thumb', layers: [l], scene, camera: defaultCamera(), customFonts: [] };
  thumbEngine.setProject(p); thumbEngine.fit(def.id === 'light-tunnel' || def.id === 'abstract-3d' ? 1.2 : 1.12); thumbEngine.renderNow();
  return thumbEngine.canvas.toDataURL('image/png');
}

export function renderStyleThumb(style: StyleDef): string {
  const p = thumbProject(style);
  thumbEngine.setProject(p); thumbEngine.fit(1.12); thumbEngine.renderNow();
  return thumbEngine.canvas.toDataURL('image/png');
}

export function renderLogo(): string {
  let a = newLayer('text', { text: { text: 'ALGAMMAL', fontId: 'anton', size: 1.6, letterSpacing: 0.05 }, pos: [0, 0.6, 0], rot: [4, -8, 0] });
  a = applyStyleToLayer(a, TEMPLATES[0]);
  let b = newLayer('text', { text: { text: '3D DESIGN STUDIO', fontId: 'cinzel', weight: 700, size: 0.5, letterSpacing: 0.32 }, pos: [0, -0.85, 0.1], rot: [4, -8, 0] });
  b = applyStyleToLayer(b, { mat: { faceColor: '#efe3c6', sideColor: '#a89368', rimColor: '#fff6de', metalness: 1, roughness: 0.2, reflection: 1.6 }, geo: { depth: 0.2, bevelDepth: 0.045, bevelSize: 0.03, bevelSegments: 5 } });
  const scene = merge(defaultScene(), TEMPLATES[0].scene as unknown);
  scene.bg = { ...scene.bg, type: 'color', color: '#06050a' }; scene.floor = { ...scene.floor, type: 'none' }; scene.shadow.on = false; scene.decor = 'none';
  scene.fx.sweep.on = false; scene.fx.lensGlow = { ...scene.fx.lensGlow, on: false };
  const p: ProjectData = { app: 'ALGAMMAL-3D-DESIGN-STUDIO', version: 1, name: 'logo', layers: [a, b], scene, camera: defaultCamera(), customFonts: [] };
  thumbEngine.setSize(1000, 340, 1); thumbEngine.setProject(p); thumbEngine.fit(1.08); thumbEngine.renderNow();
  const url = thumbEngine.canvas.toDataURL('image/png');
  thumbEngine.setSize(THUMB_W, THUMB_H, 1);
  return url;
}

let booting: Promise<{ ok: boolean; error?: string }> | null = null; let cb: (p: number, l: string) => void = () => {};
export function startBoot(onProgress: (p: number, l: string) => void) { cb = onProgress; if (!booting) booting = bootstrap((p, l) => cb(p, l)); return booting; }

const tick = () => new Promise<void>((r) => setTimeout(r, 0));

export async function bootstrap(onProgress: (pct: number, label: string) => void): Promise<{ ok: boolean; error?: string }> {
  const report = (p: number, l: string) => onProgress(Math.min(100, Math.round(p)), l);
  try {
    report(1, 'Initializing 3D Engine');
    if (!webglSupported()) return { ok: false, error: 'WebGL 2.0 is not available on this device.' };
    await tick();
    engine = new Engine(true);
    thumbEngine = new Engine(false); thumbEngine.setSize(THUMB_W, THUMB_H, 1);
    report(8, 'Initializing 3D Engine');
    await tick();

    // fonts used by default design + Arabic fallback
    const fontJobs = [['anton', 400], ['cinzel', 700], ['cairo', 700], ['cairo', 400]] as const;
    let done = 0;
    await Promise.all(fontJobs.map(async ([f, w]) => { await ensureFont(f, w); done++; report(8 + (done / fontJobs.length) * 22, 'Initializing 3D Engine'); }));

    try { useStore.getState().setThumb('logo', renderLogo()); } catch (e) { console.warn('logo render failed', e); }
    // procedural materials
    report(32, 'Loading Materials & Presets');
    for (let i = 0; i < PATTERN_IDS.length; i++) { getPattern(PATTERN_IDS[i]); report(32 + ((i + 1) / PATTERN_IDS.length) * 14, 'Loading Materials & Presets'); await tick(); }
    marbleTexture(); concreteTexture(); report(48, 'Loading Materials & Presets'); await tick();

    // thumbnails: real renders of each preset on live 3D text
    const list = [...TEMPLATES, ...STYLES];
    for (let i = 0; i < list.length; i++) {
      try { useStore.getState().setThumb(list[i].id, renderStyleThumb(list[i])); } catch (e) { console.warn('thumb failed', list[i].id, e); }
      report(48 + ((i + 1) / list.length) * 40, 'Loading Materials & Presets');
      if (i % 3 === 2) await tick();
    }
    for (let i = 0; i < SCENES.length; i++) {
      try { useStore.getState().setThumb('scene:' + SCENES[i].id, sceneThumb(SCENES[i])); } catch (e) { console.warn('scene thumb failed', SCENES[i].id, e); }
      report(88 + ((i + 1) / SCENES.length) * 6, 'Loading Materials & Presets');
      if (i % 3 === 2) await tick();
    }

    report(92, 'Preparing Workspace');
    useStore.getState().setLicense(await loadStatus());
    report(100, 'Preparing Workspace');
    return { ok: true };
  } catch (e) {
    console.error(e);
    return { ok: false, error: String(e) };
  }
}
