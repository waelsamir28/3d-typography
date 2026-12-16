// Real photo-scanned PBR texture sets (albedo + normal + roughness) for maximum realism.
// Sources: three.js examples (MIT) — brick, hardwood; Khronos glTF-Sample-Assets (CC-BY 4.0) — damask, paisley, carbon;
// ambientCG Ice002 (CC0). All images are optimised JPEGs bundled offline in src/assets/pbr/opt.
import * as THREE from 'three';
import type { PbrId } from './types';

import brickAlbedo from '@/assets/pbr/opt/brick_albedo.jpg';
import brickRough from '@/assets/pbr/opt/brick_rough.jpg';
import woodAlbedo from '@/assets/pbr/opt/wood_albedo.jpg';
import woodRough from '@/assets/pbr/opt/wood_rough.jpg';
import damaskAlbedo from '@/assets/pbr/opt/damask_albedo.jpg';
import damaskNormal from '@/assets/pbr/opt/damask_normal.jpg';
import paisleyAlbedo from '@/assets/pbr/opt/paisley_albedo.jpg';
import paisleyNormal from '@/assets/pbr/opt/paisley_normal.jpg';
import carbonNormal from '@/assets/pbr/opt/carbon_normal.jpg';
import iceAlbedo from '@/assets/pbr/opt/ice_albedo.jpg';
import iceNormal from '@/assets/pbr/opt/ice_normal.jpg';

export interface PbrDef {
  id: PbrId; name: string; group: string; credit: string;
  albedo?: string; normal?: string; rough?: string;
  repeat: number; normalStrength: number;
}

export const PBR_LIST: PbrDef[] = [
  { id: 'wood-floor', name: 'Oak Wood', group: 'Wood', credit: 'three.js · MIT', albedo: woodAlbedo, rough: woodRough, repeat: 1.6, normalStrength: 0.9 },
  { id: 'brick-wall', name: 'Red Brick', group: 'Stone', credit: 'three.js · MIT', albedo: brickAlbedo, rough: brickRough, repeat: 2.2, normalStrength: 1.2 },
  { id: 'damask', name: 'Damask Fabric', group: 'Fabric', credit: 'Khronos · CC-BY 4.0', albedo: damaskAlbedo, normal: damaskNormal, repeat: 1.4, normalStrength: 1.1 },
  { id: 'paisley', name: 'Paisley Silk', group: 'Fabric', credit: 'Khronos · CC-BY 4.0', albedo: paisleyAlbedo, normal: paisleyNormal, repeat: 1.2, normalStrength: 1.0 },
  { id: 'carbon', name: 'Carbon Fibre', group: 'Tech', credit: 'Khronos · CC-BY 4.0', normal: carbonNormal, repeat: 1.8, normalStrength: 1.4 },
  { id: 'ice', name: 'Glacier Ice', group: 'Rock', credit: 'ambientCG · CC0', albedo: iceAlbedo, normal: iceNormal, repeat: 1.2, normalStrength: 1.2 },
];

const defOf = (id: PbrId) => PBR_LIST.find((p) => p.id === id);
const loader = new THREE.TextureLoader();

interface Loaded { albedo?: THREE.Texture; normal?: THREE.Texture; rough?: THREE.Texture }
const cache = new Map<string, Loaded>();
const pendingTex = new Set<string>();
const waiting = new Map<string, (() => void)[]>();

/** Async-loads all maps of one PBR set exactly once. `onReady` fires when the last image has decoded. */
export function ensurePbr(id: PbrId, onReady?: () => void): Loaded | null {
  const def = defOf(id); if (!def) return null;
  const hit = cache.get(id);
  if (hit) return hit;
  if (onReady) { const w = waiting.get(id) ?? []; w.push(onReady); waiting.set(id, w); }
  if (pendingTex.has(id)) return null;
  pendingTex.add(id);
  const out: Loaded = {};
  const jobs: Promise<void>[] = [];
  const load = (url: string | undefined, srgb: boolean, key: keyof Loaded) => {
    if (!url) return;
    jobs.push(new Promise<void>((res) => {
      loader.load(url, (t) => {
        t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
        t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.needsUpdate = true;
        out[key] = t; res();
      }, undefined, () => res());
    }));
  };
  load(def.albedo, true, 'albedo'); load(def.normal, false, 'normal'); load(def.rough, false, 'rough');
  void Promise.all(jobs).then(() => {
    cache.set(id, out);
    const w = waiting.get(id) ?? []; waiting.delete(id);
    w.forEach((f) => f());
  });
  return null;
}

/** synchronously returns already-loaded maps (null while still decoding) */
export function pbrMaps(id: PbrId | null): Loaded | null {
  if (!id) return null;
  return cache.get(id) ?? null;
}

export const pbrDef = defOf;
