// ALGAMMAL 3D DESIGN STUDIO — core data model (all settings are plain JSON → fully re-editable & saveable)
export type Vec3 = [number, number, number];

export type TextureId =
  | 'none' | 'brushed' | 'carbon' | 'glitter' | 'diamond' | 'water' | 'islamic' | 'foil' | 'roughgold' | 'hammered' | 'leather' | 'wood' | 'scales' | 'knurl' | 'sand' | 'crackle' | 'ripple' | 'weave'
  | 'marble' | 'circuit' | 'honeycomb' | 'camo' | 'topo' | 'custom';

export interface MatSettings {
  faceColor: string; sideColor: string; rimColor: string;
  gradientOn: boolean; gradient: [string, string, string]; gradientAngle: number;
  metalness: number; roughness: number; clearcoat: number; clearcoatRoughness: number;
  reflection: number; opacity: number; transmission: number; ior: number; thickness: number;
  specular: number; iridescence: number;
  emissive: string; emissiveIntensity: number; sideGlow: number;
  texture: TextureId; textureScale: number; textureStrength: number;
  customNormal: string | null;
  customAlbedo: string | null;
  pbr: PbrId | null;              // real photo-scanned PBR texture set (albedo + normal + roughness)
  sheen: number; sheenColor: string; sheenRoughness: number; anisotropy: number; anisotropyRotation: number;
  specularTint: string; dispersion: number; tint: string; tintDistance: number; shine: number;
}

export type EdgeStyle = 'round' | 'chamfer' | 'sharp';
export interface GeoSettings {
  depth: number; bevelDepth: number; bevelSize: number; bevelSegments: number; curveSegments: number;
  edgeStyle: EdgeStyle; smooth: number; inflate: number;
  casing: boolean; casingThickness: number; casingColor: string; casingOpacity: number;
  taper: number; leanX: number; leanY: number; relief: number; reliefScale: number;
  wrap: number;                   // 0 = flat, 0.25 = quarter cylinder, 0.5 = half, 1 = full 360° wrap around a product
}

export interface DeformSettings {
  bend: number; skew: number; wave: number; waveFreq: number; twist: number;
  flag: number; bulge: number; perspective: number;
}

export interface TextSettings {
  text: string; fontId: string; size: number; weight: number; letterSpacing: number;
  lineHeight: number; align: 'left' | 'center' | 'right'; width: number; height: number;
  wordSpacing: number; jitter: number; textCase: 'none' | 'upper' | 'lower';
}

export type LayerKind = 'text' | 'object' | 'shape' | 'decoration' | 'light' | 'logo';
export type ObjectType = 'sphere' | 'torus' | 'box' | 'knot' | 'icosa' | 'cone' | 'cylinder' | 'gem'
  // product mockups
  | 'jar' | 'bottle' | 'cup' | 'can' | 'tube' | 'carton' | 'pill' | 'podium';
export type PbrId = 'wood-floor' | 'brick-wall' | 'damask' | 'paisley' | 'carbon' | 'ice';
export type ShapeType = 'rect' | 'rounded' | 'circle' | 'star' | 'heart' | 'hexagon' | 'badge' | 'diamond';
export type DecoType = 'sparkles' | 'stars' | 'bokeh' | 'dust';

export interface DecoSettings { type: DecoType; count: number; spread: number; size: number; color: string; seed: number }
export interface LightLayerSettings { type: 'point' | 'spot'; color: string; intensity: number }
export interface LogoSettings {
  src: string | null; name: string;
  mode: '3d' | 'flat';            // 3d = real extruded mesh from the transparent silhouette, flat = textured card
  threshold: number; detail: number; simplify: number; smooth: number;
  artFace: boolean;               // 3d mode: keep the artwork colours on the front face, extruded metallic sides
  bgKey: 'auto' | 'alpha' | 'white' | 'dark'; // how the silhouette is separated from the background
}

export interface Layer {
  id: string; kind: LayerKind; name: string;
  visible: boolean; locked: boolean; opacity: number;
  pos: Vec3; rot: Vec3; scale: Vec3;
  text: TextSettings; geo: GeoSettings; deform: DeformSettings; mat: MatSettings;
  objectType: ObjectType; shapeType: ShapeType; deco: DecoSettings; light: LightLayerSettings; logo: LogoSettings;
  iconId: string | null;          // shape layers can be a ready-made vector icon
  styleId?: string;
}

export interface LightDef { on: boolean; intensity: number; color: string; pos: Vec3; size: number }
export type ToneId = 'neutral' | 'aces' | 'agx' | 'cineon' | 'linear';
export interface BloomDef { on: boolean; strength: number; radius: number; threshold: number }
export type BgPattern = 'none' | 'grid' | 'dots' | 'stripes' | 'rays' | 'waves' | 'rings' | 'noise' | 'bokeh' | 'stars' | 'diamonds' | 'hex';
export interface BgSettings {
  type: 'color' | 'gradient' | 'radial' | 'image' | 'transparent';
  color: string; color2: string; angle: number; image: string | null; fit: 'cover' | 'contain';
  stops?: string[]; pattern?: BgPattern; patternColor?: string; patternOpacity?: number; patternScale?: number;
}
export type EnvPreset = 'studio' | 'luxury' | 'cool' | 'neon' | 'crystal' | 'white' | 'dark' | 'tunnel' | 'warm';
export type Decor = 'none' | 'tunnel' | 'abstract' | 'cyber' | 'crystal' | 'stars' | 'spotlight';
export type FloorType = 'none' | 'shadow' | 'glossy' | 'marble' | 'concrete' | 'podium';

export interface SceneSettings {
  name: string; bg: BgSettings; bgVisible: boolean;
  decor: Decor; decorColor: string; decorColor2: string;
  floor: { type: FloorType; color: string; roughness: number; reflect: number };
  env: EnvPreset; envIntensity: number; exposure: number; ambient: number;
  lightsOn: boolean;
  lights: { key: LightDef; fill: LightDef; rim: LightDef; back: LightDef; top: LightDef; bounce: LightDef };
  envRotation: number; envBlur: number; tone: ToneId;
  shadow: { on: boolean; opacity: number; softness: number; contact: boolean; contactOpacity: number; color: string; quality: 'std' | 'high' };
  fx: {
    bloom: BloomDef; neon: BloomDef; ao: { on: boolean; intensity: number; radius: number; samples: number };
    lensGlow: { on: boolean; intensity: number; color: string };
    sweep: { on: boolean; speed: number; intensity: number; color: string; pos: number };
    highlights: number;
    vignette: { on: boolean; strength: number }; grain: { on: boolean; strength: number }; aberration: { on: boolean; strength: number };
  };
}

export interface CameraState { fov: number; pos: Vec3 | null; target: Vec3 | null }
export interface CustomFontData { id: string; name: string; data: string }
export interface ProjectData {
  app: 'ALGAMMAL-3D-DESIGN-STUDIO'; version: number; name: string;
  layers: Layer[]; scene: SceneSettings; camera: CameraState; customFonts: CustomFontData[];
}

export const uid = () => Math.random().toString(36).slice(2, 10);

export function isPlain(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}
export function merge<T>(base: T, patch: unknown): T {
  if (!isPlain(base) || !isPlain(patch)) return (patch === undefined ? base : (patch as T));
  const out: Record<string, unknown> = { ...(base as Record<string, unknown>) };
  for (const k of Object.keys(patch)) {
    const pv = (patch as Record<string, unknown>)[k];
    if (pv === undefined) continue;
    out[k] = isPlain(out[k]) && isPlain(pv) ? merge(out[k], pv) : pv;
  }
  return out as T;
}
export type DeepPartial<T> = { [K in keyof T]?: T[K] extends object ? (T[K] extends Array<unknown> ? T[K] : DeepPartial<T[K]>) : T[K] };
export const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));

export const defaultMat = (): MatSettings => ({
  faceColor: '#ffc94d', sideColor: '#b9791b', rimColor: '#ffe28f',
  gradientOn: false, gradient: ['#fff2b0', '#e0a21f', '#7a4a0c'], gradientAngle: 90,
  metalness: 1, roughness: 0.18, clearcoat: 0.3, clearcoatRoughness: 0.08,
  reflection: 1.6, opacity: 1, transmission: 0, ior: 1.5, thickness: 0.6,
  specular: 1, iridescence: 0,
  emissive: '#000000', emissiveIntensity: 0, sideGlow: 0.5,
  texture: 'none', textureScale: 1, textureStrength: 0.6, customNormal: null, customAlbedo: null, pbr: null,
  sheen: 0, sheenColor: '#ffffff', sheenRoughness: 0.5, anisotropy: 0, anisotropyRotation: 0,
  specularTint: '#ffffff', dispersion: 0, tint: '#ffffff', tintDistance: 0, shine: 0,
});
export const defaultGeo = (): GeoSettings => ({
  depth: 0.5, bevelDepth: 0.09, bevelSize: 0.06, bevelSegments: 8, curveSegments: 10,
  edgeStyle: 'round', smooth: 50, inflate: 0,
  casing: false, casingThickness: 0.03, casingColor: '#bfe8ff', casingOpacity: 0.35,
  taper: 0, leanX: 0, leanY: 0, relief: 0, reliefScale: 1, wrap: 0,
});
export const defaultDeform = (): DeformSettings => ({
  bend: 0, skew: 0, wave: 0, waveFreq: 1.2, twist: 0, flag: 0, bulge: 0, perspective: 0,
});
export const defaultLogo = (): LogoSettings => ({
  src: null, name: '', mode: '3d', threshold: 0.5, detail: 224, simplify: 0.35, smooth: 0.5, artFace: true, bgKey: 'auto',
});
export const defaultText = (): TextSettings => ({
  text: 'ALG 3D DESIGN', fontId: 'anton', size: 1.5, weight: 400, letterSpacing: 0.02,
  lineHeight: 1.1, align: 'center', width: 1, height: 1, wordSpacing: 0, jitter: 0, textCase: 'none',
});

export function newLayer(kind: LayerKind, over: DeepPartial<Layer> = {}): Layer {
  const names: Record<LayerKind, string> = { text: 'Text', object: '3D Object', shape: 'Shape', decoration: 'Decoration', light: 'Light', logo: 'Logo' };
  const base: Layer = {
    id: uid(), kind, name: names[kind], visible: true, locked: false, opacity: 1,
    pos: [0, 0, 0], rot: [0, 0, 0], scale: [1, 1, 1],
    text: defaultText(), geo: defaultGeo(), deform: defaultDeform(), mat: defaultMat(),
    objectType: 'sphere', shapeType: 'rounded',
    deco: { type: 'sparkles', count: 40, spread: 6, size: 0.35, color: '#fff2b8', seed: 7 },
    light: { type: 'point', color: '#ffd9a0', intensity: 60 },
    logo: defaultLogo(), iconId: null,
  };
  return merge(base, over as unknown) as Layer;
}

const L = (on: boolean, intensity: number, color: string, pos: Vec3): LightDef => ({ on, intensity, color, pos, size: 1 });

export const defaultScene = (): SceneSettings => ({
  name: 'Black Luxury Studio',
  bg: { type: 'radial', color: '#26211a', color2: '#050505', angle: 90, image: null, fit: 'cover', pattern: 'none', patternColor: '#ffffff', patternOpacity: 0.16, patternScale: 1 },
  bgVisible: true,
  decor: 'none', decorColor: '#ffcf70', decorColor2: '#ff8a3d',
  floor: { type: 'glossy', color: '#0a0a0a', roughness: 0.2, reflect: 0.32 },
  env: 'luxury', envIntensity: 1, exposure: 1.0, ambient: 0.15,
  lightsOn: true,
  lights: {
    key: L(true, 3.2, '#fff1d6', [-6, 8, 10]),
    fill: L(true, 0.9, '#cfe0ff', [8, 2, 8]),
    rim: L(true, 2.6, '#ffd9a1', [7, 6, -6]),
    back: L(true, 1.5, '#ffffff', [-8, 5, -8]),
    top: L(false, 1.6, '#ffffff', [0, 14, 3]),
    bounce: L(false, 0.9, '#ffd9a0', [0, -6, 7]),
  },
  envRotation: 0, envBlur: 0, tone: 'neutral',
  shadow: { on: true, opacity: 0.6, softness: 4, contact: true, contactOpacity: 0.5, color: '#000000', quality: 'std' },
  fx: {
    bloom: { on: true, strength: 0.22, radius: 0.5, threshold: 0.88 },
    neon: { on: false, strength: 0.5, radius: 0.8, threshold: 0.88 },
    ao: { on: false, intensity: 1, radius: 0.45, samples: 16 },
    lensGlow: { on: false, intensity: 0.6, color: '#ffe9b5' },
    sweep: { on: false, speed: 0.35, intensity: 40, color: '#fff4dd', pos: 0.5 },
    highlights: 1,
    vignette: { on: false, strength: 0.45 }, grain: { on: false, strength: 0.4 }, aberration: { on: false, strength: 0.35 },
  },
});

export const defaultCamera = (): CameraState => ({ fov: 32, pos: null, target: null });
