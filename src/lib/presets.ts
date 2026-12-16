// Templates, styles, materials and scenes — pure configuration presets applied to live 3D text (never flat images)
import type { DeepPartial, DeformSettings, GeoSettings, Layer, MatSettings, ProjectData, SceneSettings } from './types';
import { EXTRA_MATERIALS, EXTRA_SCENES, EXTRA_STYLES, EXTRA_TEMPLATES } from './presetsExtra';
import { MORE_MATERIALS, MORE_SCENES, MORE_STYLES, MORE_TEMPLATES } from './presetsMore';
import { clone, defaultCamera, defaultDeform, defaultGeo, defaultMat, defaultScene, merge, newLayer } from './types';

export interface StylePatch { mat?: Partial<MatSettings>; geo?: Partial<GeoSettings>; deform?: Partial<DeformSettings>; scene?: DeepPartial<SceneSettings>; fontId?: string }
export interface StyleDef extends StylePatch { id: string; name: string; group: string; desc?: string; withScene?: boolean }

const metal = (face: string, side: string, rim: string, rough = 0.15, extra: Partial<MatSettings> = {}): Partial<MatSettings> => ({
  faceColor: face, sideColor: side, rimColor: rim, metalness: 1, roughness: rough, clearcoat: 0.3, clearcoatRoughness: 0.08, reflection: 1.7, ...extra,
});
const L = (intensity: number, color: string, pos: [number, number, number], on = true) => ({ on, intensity, color, pos });
const bevel = (depth: number, bd: number, bs: number, seg: number, extra: Partial<GeoSettings> = {}): Partial<GeoSettings> => ({ depth, bevelDepth: bd, bevelSize: bs, bevelSegments: seg, ...extra });

// ---------------- 10 premium templates ----------------
const BASE_TEMPLATES: StyleDef[] = [
  {
    id: 'royal-gold', name: 'ROYAL GOLD', group: 'template', desc: '24K gold · strong reflections · luxury lighting',
    mat: metal('#ffc94d', '#b9791b', '#ffe9a0', 0.16, { clearcoat: 0.4, clearcoatRoughness: 0.06, reflection: 1.9 }),
    geo: bevel(0.55, 0.1, 0.065, 9, { curveSegments: 12, smooth: 55 }),
    scene: {
      name: 'Royal Gold', env: 'luxury', exposure: 1.05, bg: { type: 'radial', color: '#2a2217', color2: '#050403' }, decor: 'none',
      floor: { type: 'glossy', color: '#0a0805', reflect: 0.31, roughness: 0.2 },
      lights: { key: L(3.4, '#fff0d2', [-6, 8, 10]), fill: L(0.9, '#cfe0ff', [8, 2, 8]), rim: L(3, '#ffd58a', [7, 6, -6]), back: L(1.5, '#ffffff', [-8, 5, -8]) },
      fx: { bloom: { on: true, strength: 0.25, radius: 0.5, threshold: 0.88 }, neon: { on: false }, lensGlow: { on: false }, sweep: { on: false } },
    },
  },
  {
    id: 'liquid-chrome', name: 'LIQUID CHROME', group: 'template', desc: 'Mirror chrome · rounded edges · silver depth',
    mat: metal('#eef2f8', '#b8c2d2', '#ffffff', 0.025, { reflection: 2.1, clearcoat: 0.6, clearcoatRoughness: 0.02, iridescence: 0.12 }),
    geo: bevel(0.55, 0.16, 0.1, 10, { inflate: 0.45, smooth: 80 }),
    scene: {
      name: 'Liquid Chrome', env: 'studio', exposure: 1, bg: { type: 'gradient', color: '#2c3340', color2: '#0b0d12', angle: 90 }, decor: 'none',
      floor: { type: 'glossy', color: '#0b0d12', reflect: 0.37, roughness: 0.1 },
      lights: { key: L(3.2, '#ffffff', [-6, 8, 10]), fill: L(1.2, '#bcd6ff', [8, 2, 8]), rim: L(2.8, '#d8e8ff', [7, 6, -6]), back: L(1.5, '#ffffff', [-8, 5, -8]) },
      fx: { bloom: { on: true, strength: 0.15, radius: 0.4, threshold: 0.9 }, neon: { on: false }, lensGlow: { on: false }, sweep: { on: false } },
    },
  },
  {
    id: 'brushed-metal', name: 'BRUSHED METAL', group: 'template', desc: 'Fine brushed lines · realistic roughness · dark rims',
    mat: metal('#b9bec7', '#2f333a', '#767c88', 0.36, { texture: 'brushed', textureStrength: 0.7, textureScale: 1.4, clearcoat: 0, reflection: 1.3 }),
    geo: bevel(0.65, 0.045, 0.035, 2, { edgeStyle: 'chamfer', smooth: 30 }),
    scene: {
      name: 'Brushed Metal', env: 'dark', exposure: 1.05, bg: { type: 'radial', color: '#2b2e33', color2: '#0b0c0e' }, decor: 'none',
      floor: { type: 'glossy', color: '#111214', reflect: 0.15, roughness: 0.3 },
      lights: { key: L(3.4, '#ffffff', [-6, 8, 10]), fill: L(1, '#d5e2f5', [8, 2, 8]), rim: L(2.4, '#ffffff', [7, 6, -6]), back: L(1.2, '#ffffff', [-8, 5, -8]) },
      fx: { bloom: { on: false }, neon: { on: false }, lensGlow: { on: false }, sweep: { on: false } },
    },
  },
  {
    id: 'diamond-luxury', name: 'DIAMOND LUXURY', group: 'template', desc: 'Gold faceted surface · multi-reflections · sparkling rims',
    mat: metal('#ffd978', '#c28a22', '#fff3c4', 0.1, { texture: 'diamond', textureStrength: 0.8, textureScale: 1.2, clearcoat: 0.8, reflection: 2.2 }),
    geo: bevel(0.5, 0.1, 0.08, 3, { smooth: 14 }),
    scene: {
      name: 'Diamond Luxury', env: 'crystal', exposure: 1, bg: { type: 'radial', color: '#1c1a2b', color2: '#05050a' }, decor: 'none',
      floor: { type: 'glossy', color: '#08080d', reflect: 0.31, roughness: 0.12 },
      lights: { key: L(3.2, '#fff4de', [-6, 8, 10]), fill: L(1, '#d9e4ff', [8, 2, 8]), rim: L(3, '#ffffff', [7, 6, -6]), back: L(1.6, '#ffe7b3', [-8, 5, -8]) },
      fx: { bloom: { on: true, strength: 0.3, radius: 0.5, threshold: 0.85 }, neon: { on: false }, lensGlow: { on: true, intensity: 0.7, color: '#fff1c9' }, sweep: { on: true, speed: 0.25, intensity: 45, color: '#fff6e0' } },
    },
  },
  {
    id: 'black-chrome', name: 'BLACK CHROME', group: 'template', desc: 'Glossy black metal · silver reflections · cinematic light',
    mat: metal('#0b0b0d', '#050506', '#23262c', 0.05, { clearcoat: 1, clearcoatRoughness: 0.02, reflection: 2.4 }),
    geo: bevel(0.6, 0.12, 0.08, 10, { smooth: 70 }),
    scene: {
      name: 'Black Chrome', env: 'studio', exposure: 1.1, bg: { type: 'radial', color: '#2b2b30', color2: '#020203' }, decor: 'none',
      floor: { type: 'glossy', color: '#050506', reflect: 0.4, roughness: 0.06 },
      lights: { key: L(4, '#ffffff', [-6, 8, 10]), fill: L(0.8, '#cfe0ff', [8, 2, 8]), rim: L(4, '#cfe0ff', [7, 6, -6]), back: L(2, '#ffffff', [-8, 5, -8]) },
      fx: { bloom: { on: true, strength: 0.15, radius: 0.4, threshold: 0.92 }, neon: { on: false }, lensGlow: { on: false }, sweep: { on: false } },
    },
  },
  {
    id: 'rose-gold', name: 'ROSE GOLD', group: 'template', desc: 'Warm pink metal · soft edges · natural shine',
    mat: metal('#f4a896', '#b9705e', '#ffd8cb', 0.2, { clearcoat: 0.3, reflection: 1.7 }),
    geo: bevel(0.5, 0.1, 0.075, 8, { smooth: 65 }),
    scene: {
      name: 'Rose Gold', env: 'warm', exposure: 1.05, bg: { type: 'gradient', color: '#3a2328', color2: '#0e0709', angle: 90 }, decor: 'none',
      floor: { type: 'glossy', color: '#1a0e10', reflect: 0.28, roughness: 0.15 },
      lights: { key: L(3.2, '#ffe6dc', [-6, 8, 10]), fill: L(1, '#ffd6e0', [8, 2, 8]), rim: L(2.8, '#ffc2b0', [7, 6, -6]), back: L(1.4, '#ffffff', [-8, 5, -8]) },
      fx: { bloom: { on: true, strength: 0.2, radius: 0.5, threshold: 0.88 }, neon: { on: false }, lensGlow: { on: false }, sweep: { on: false } },
    },
  },
  {
    id: 'copper-industrial', name: 'COPPER INDUSTRIAL', group: 'template', desc: 'Real copper · rough hammered surface · dark sides',
    mat: metal('#c9743c', '#3d2212', '#9a5128', 0.42, { texture: 'hammered', textureStrength: 0.9, textureScale: 1.2, clearcoat: 0, reflection: 1.5 }),
    geo: bevel(0.75, 0.05, 0.04, 3, { smooth: 35 }),
    scene: {
      name: 'Copper Industrial', env: 'warm', exposure: 1.05, bg: { type: 'radial', color: '#2a2623', color2: '#0a0908' }, decor: 'none',
      floor: { type: 'concrete', color: '#8a8580', reflect: 0.06, roughness: 0.9 },
      lights: { key: L(3.6, '#ffd7b0', [-6, 8, 10]), fill: L(0.7, '#9fb4cf', [8, 2, 8]), rim: L(2.4, '#ffb070', [7, 6, -6]), back: L(1.2, '#ffffff', [-8, 5, -8]) },
      shadow: { on: true, opacity: 0.8, softness: 3, contact: true, contactOpacity: 0.6 },
      fx: { bloom: { on: false }, neon: { on: false }, lensGlow: { on: false }, sweep: { on: false } },
    },
  },
  {
    id: 'crystal-glass', name: 'CRYSTAL GLASS', group: 'template', desc: 'Transparent glass · refraction · crystal edges',
    mat: { faceColor: '#eaf7ff', sideColor: '#bfe6ff', rimColor: '#ffffff', metalness: 0, roughness: 0.02, transmission: 1, ior: 1.5, thickness: 1.2, clearcoat: 1, clearcoatRoughness: 0, reflection: 2.4, specular: 1 },
    geo: bevel(0.55, 0.14, 0.09, 8, { smooth: 45, casing: true, casingThickness: 0.035, casingColor: '#bfe9ff', casingOpacity: 0.28 }),
    scene: {
      name: 'Crystal Glass', env: 'crystal', exposure: 1, bg: { type: 'gradient', color: '#5b7fa6', color2: '#14202e', angle: 90 }, decor: 'none',
      floor: { type: 'glossy', color: '#10202e', reflect: 0.28, roughness: 0.08 },
      lights: { key: L(3.4, '#ffffff', [-6, 8, 10]), fill: L(1.4, '#cfe8ff', [8, 2, 8]), rim: L(3, '#ffffff', [7, 6, -6]), back: L(2, '#ffffff', [-8, 5, -8]) },
      fx: { bloom: { on: true, strength: 0.2, radius: 0.5, threshold: 0.9 }, neon: { on: false }, lensGlow: { on: false }, sweep: { on: false } },
    },
  },
  {
    id: 'neon-energy', name: 'NEON ENERGY', group: 'template', desc: 'Glowing neon letters · outer glow · colour reflections',
    mat: { faceColor: '#ffd9f7', sideColor: '#a21caf', rimColor: '#ff2bd6', metalness: 0.1, roughness: 0.35, clearcoat: 0.4, emissive: '#ff2bd6', emissiveIntensity: 1.5, sideGlow: 0.9, reflection: 1 },
    geo: bevel(0.35, 0.12, 0.09, 8, { inflate: 0.3, smooth: 70 }),
    scene: {
      name: 'Neon Energy', env: 'neon', exposure: 1, bg: { type: 'radial', color: '#1b0b2b', color2: '#030208' }, decor: 'cyber', decorColor: '#22d3ff', decorColor2: '#ff2bd6',
      floor: { type: 'glossy', color: '#05030a', reflect: 0.34, roughness: 0.1 },
      lights: { key: L(1.4, '#c084fc', [-6, 8, 10]), fill: L(0.6, '#22d3ff', [8, 2, 8]), rim: L(3.5, '#22d3ff', [7, 6, -6]), back: L(2.5, '#ff2bd6', [-8, 5, -8]) },
      fx: { bloom: { on: true, strength: 0.45, radius: 0.55, threshold: 0.8 }, neon: { on: true, strength: 0.5, radius: 0.8, threshold: 0.88 }, lensGlow: { on: false }, sweep: { on: false } },
    },
  },
  {
    id: 'premium-candy', name: 'PREMIUM CANDY', group: 'template', desc: 'Inflated letters · ultra glossy · bright candy colours',
    mat: { faceColor: '#ff4fa3', sideColor: '#ff2d8a', rimColor: '#ff9bd0', gradientOn: true, gradient: ['#ff9ad0', '#ff3d97', '#ff6ec7'], gradientAngle: 90, metalness: 0, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.03, reflection: 1.4, specular: 1 },
    geo: bevel(0.7, 0.18, 0.12, 10, { inflate: 1.1, smooth: 90 }),
    scene: {
      name: 'Premium Candy', env: 'white', exposure: 1, bg: { type: 'gradient', color: '#ffd6ec', color2: '#b9a7ff', angle: 70 }, decor: 'none',
      floor: { type: 'glossy', color: '#f6d9ff', reflect: 0.22, roughness: 0.12 },
      lights: { key: L(3.2, '#ffffff', [-6, 8, 10]), fill: L(1.2, '#ffe1f2', [8, 2, 8]), rim: L(2, '#ffffff', [7, 6, -6]), back: L(1.2, '#ffffff', [-8, 5, -8]) },
      shadow: { on: true, opacity: 0.35, softness: 6, contact: true, contactOpacity: 0.3 },
      fx: { bloom: { on: false }, neon: { on: false }, lensGlow: { on: false }, sweep: { on: false } },
    },
  },
];

// ---------------- advanced style library ----------------
const neon = (c: string, extra: Partial<MatSettings> = {}): Partial<MatSettings> => ({
  faceColor: '#ffffff', sideColor: c, rimColor: c, metalness: 0.1, roughness: 0.35, clearcoat: 0.3, emissive: c, emissiveIntensity: 1.6, sideGlow: 0.9, reflection: 1, ...extra,
});
const neonScene = (c1: string, c2: string): DeepPartial<SceneSettings> => ({
  env: 'neon', bg: { type: 'radial', color: '#14091f', color2: '#020106' },
  fx: { bloom: { on: true, strength: 0.45, radius: 0.55, threshold: 0.8 }, neon: { on: true, strength: 0.5, radius: 0.8, threshold: 0.88 } },
  lights: { rim: L(3.2, c1, [7, 6, -6]), back: L(2.4, c2, [-8, 5, -8]) },
});
const G = (id: string, name: string, group: string, mat: Partial<MatSettings>, geo: Partial<GeoSettings> = {}, extra: Partial<StyleDef> = {}): StyleDef => ({ id, name, group, mat, geo, ...extra });

const BASE_STYLES: StyleDef[] = [
  // Metallic
  G('gold-mirror', 'Gold Mirror', 'Metallic', metal('#ffcf5a', '#a8700f', '#fff0a8', 0.03, { reflection: 2 }), bevel(0.5, 0.1, 0.07, 8)),
  G('silver-mirror', 'Silver Mirror', 'Metallic', metal('#e9ecf1', '#9aa3b0', '#ffffff', 0.03, { reflection: 2 }), bevel(0.5, 0.1, 0.07, 8)),
  G('liquid-metal', 'Liquid Metal', 'Metallic', metal('#dfe5ee', '#8e99aa', '#ffffff', 0.04, { iridescence: 0.1, reflection: 2.1 }), bevel(0.5, 0.15, 0.1, 10, { inflate: 0.5, smooth: 80 })),
  G('brushed-aluminum', 'Brushed Aluminum', 'Metallic', metal('#c4c8cf', '#6b707a', '#9aa0aa', 0.34, { texture: 'brushed', textureStrength: 0.7, textureScale: 1.4, clearcoat: 0 }), bevel(0.55, 0.04, 0.03, 2, { edgeStyle: 'chamfer' })),
  G('carbon-fiber', 'Carbon Fiber', 'Metallic', { faceColor: '#15161a', sideColor: '#08090b', rimColor: '#2a2c33', metalness: 0.3, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.05, texture: 'carbon', textureScale: 1.5, textureStrength: 1, reflection: 1.5 }, bevel(0.55, 0.05, 0.04, 3)),
  G('black-titanium', 'Black Titanium', 'Metallic', metal('#2a2c31', '#15171a', '#5a5f69', 0.28, { clearcoat: 0.2 }), bevel(0.6, 0.07, 0.05, 4)),
  G('bronze', 'Bronze', 'Metallic', metal('#b87b3f', '#5e3a18', '#e0a063', 0.3), bevel(0.55, 0.08, 0.06, 6)),
  G('platinum', 'Platinum', 'Metallic', metal('#dfe3e8', '#aeb4bd', '#ffffff', 0.12), bevel(0.5, 0.09, 0.07, 7)),
  G('holographic', 'Holographic Metal', 'Metallic', metal('#d8e0ee', '#8d96b3', '#ffffff', 0.08, { iridescence: 1, reflection: 2 }), bevel(0.5, 0.1, 0.07, 8)),
  G('rainbow-chrome', 'Rainbow Chrome', 'Metallic', metal('#ffffff', '#b8c0d6', '#ffffff', 0.03, { iridescence: 1, reflection: 2.2, gradientOn: true, gradient: ['#ff7ad9', '#7affc8', '#7aa7ff'], gradientAngle: 45 }), bevel(0.5, 0.12, 0.09, 9, { smooth: 75 })),
  // Luxury
  G('gold-foil', 'Gold Foil', 'Luxury', metal('#f2c14e', '#a57313', '#ffe69a', 0.3, { texture: 'foil', textureStrength: 0.8, textureScale: 1.5 }), bevel(0.3, 0.05, 0.04, 4)),
  G('gold-leaf', 'Gold Leaf', 'Luxury', metal('#e9b94a', '#8a5a10', '#f9dc86', 0.42, { texture: 'foil', textureStrength: 1, textureScale: 3, clearcoat: 0 }), bevel(0.25, 0.04, 0.03, 3)),
  G('champagne-gold', 'Champagne Gold', 'Luxury', metal('#ecd9b0', '#b49a68', '#fff4d6', 0.18), bevel(0.45, 0.08, 0.06, 7)),
  G('diamond-gold', 'Diamond Gold', 'Luxury', metal('#ffd978', '#b8821f', '#fff3c4', 0.1, { texture: 'diamond', textureStrength: 0.8, reflection: 2.2 }), bevel(0.5, 0.1, 0.08, 3, { smooth: 14 })),
  G('black-gold', 'Glossy Black & Gold', 'Luxury', { faceColor: '#0a0a0b', sideColor: '#c9941f', rimColor: '#ffd36b', metalness: 0.85, roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.02, reflection: 2 }, bevel(0.55, 0.1, 0.07, 8)),
  G('metallic-gradient', 'Metallic Gradient', 'Luxury', metal('#ffe9a8', '#a8700f', '#ffe9a8', 0.14, { gradientOn: true, gradient: ['#fff2b0', '#e0a21f', '#7a4a0c'], gradientAngle: 90 }), bevel(0.5, 0.1, 0.07, 8)),
  // Creative
  G('inflated-3d', 'Inflated 3D', 'Creative', { faceColor: '#ff6b6b', sideColor: '#e04848', rimColor: '#ff9d9d', metalness: 0, roughness: 0.25, clearcoat: 0.6, clearcoatRoughness: 0.1, reflection: 1.2 }, bevel(0.6, 0.18, 0.12, 10, { inflate: 1.3, smooth: 90 })),
  G('bubble-letters', 'Bubble Letters', 'Creative', { faceColor: '#d6f1ff', sideColor: '#bfe8ff', rimColor: '#ffffff', metalness: 0, roughness: 0.02, transmission: 1, thickness: 0.5, iridescence: 1, clearcoat: 1, reflection: 2 }, bevel(0.6, 0.18, 0.12, 10, { inflate: 1.5, smooth: 90 })),
  G('jelly', 'Jelly', 'Creative', { faceColor: '#7cf29a', sideColor: '#4cd878', rimColor: '#c9ffd8', metalness: 0, roughness: 0.08, transmission: 0.6, thickness: 1.5, clearcoat: 1, reflection: 1.5 }, bevel(0.6, 0.16, 0.11, 10, { inflate: 1, smooth: 90 })),
  G('gummy', 'Gummy', 'Creative', { faceColor: '#ff8a3d', sideColor: '#e56a1c', rimColor: '#ffc08f', metalness: 0, roughness: 0.3, transmission: 0.25, thickness: 1, clearcoat: 0.8, reflection: 1.2 }, bevel(0.6, 0.16, 0.11, 10, { inflate: 0.8, smooth: 90 })),
  G('retro-3d', 'Retro 3D', 'Creative', { faceColor: '#ffd23f', sideColor: '#ef476f', rimColor: '#ffd23f', metalness: 0, roughness: 0.55, clearcoat: 0.1, reflection: 0.6 }, { depth: 1.1, edgeStyle: 'sharp', smooth: 20 }),
  G('cartoon-3d', 'Cartoon 3D', 'Creative', { faceColor: '#4cc9f0', sideColor: '#3a0ca3', rimColor: '#f72585', metalness: 0, roughness: 0.5, clearcoat: 0.2, reflection: 0.8 }, bevel(0.8, 0.1, 0.08, 4, { smooth: 60 })),
  G('iridescent', 'Iridescent', 'Creative', { faceColor: '#f3e8ff', sideColor: '#d9c7ff', rimColor: '#ffffff', metalness: 0.5, roughness: 0.12, iridescence: 1, clearcoat: 1, reflection: 2 }, bevel(0.5, 0.1, 0.07, 8)),
  G('embossed', 'Embossed', 'Creative', { faceColor: '#c9ccd1', sideColor: '#a6aab0', rimColor: '#e6e8eb', metalness: 0, roughness: 0.6, reflection: 0.5 }, bevel(0.12, 0.05, 0.03, 4)),
  G('debossed', 'Debossed', 'Creative', { faceColor: '#8b8f96', sideColor: '#4a4d52', rimColor: '#6e7279', metalness: 0, roughness: 0.7, reflection: 0.4 }, bevel(0.08, 0.03, 0.025, 3)),
  // Lighting
  G('neon-glow', 'Neon Glow', 'Lighting', neon('#00f0ff'), bevel(0.3, 0.1, 0.08, 6, { inflate: 0.25 }), { scene: neonScene('#00f0ff', '#8b5cff'), withScene: true }),
  G('electric-blue', 'Electric Blue', 'Lighting', neon('#2d7bff'), bevel(0.3, 0.1, 0.08, 6, { inflate: 0.25 }), { scene: neonScene('#2d7bff', '#00d0ff'), withScene: true }),
  G('red-neon', 'Red Neon', 'Lighting', neon('#ff2a2a'), bevel(0.3, 0.1, 0.08, 6, { inflate: 0.25 }), { scene: neonScene('#ff2a2a', '#ff7a2a'), withScene: true }),
  G('rgb', 'RGB', 'Lighting', neon('#7a7a7a', { gradientOn: true, gradient: ['#ff2d55', '#34ff7a', '#2d7bff'], gradientAngle: 0, emissiveIntensity: 1.2 }), bevel(0.3, 0.1, 0.08, 6), { scene: neonScene('#ff2d55', '#2d7bff'), withScene: true }),
  G('laser', 'Laser', 'Lighting', neon('#ff1744', { emissiveIntensity: 2.2 }), bevel(0.12, 0.04, 0.03, 3), { scene: neonScene('#ff1744', '#ff1744'), withScene: true }),
  G('light-streaks', 'Light Streaks', 'Lighting', metal('#eef2f8', '#9aa3b0', '#ffffff', 0.06, { reflection: 2 }), bevel(0.5, 0.1, 0.07, 8), { scene: { fx: { sweep: { on: true, speed: 0.4, intensity: 70, color: '#dfeaff' }, lensGlow: { on: true, intensity: 0.8, color: '#dfeaff' }, bloom: { on: true, strength: 0.3 } } }, withScene: true }),
  G('star-sparkles', 'Star Sparkles', 'Lighting', metal('#ffd978', '#b8821f', '#fff3c4', 0.22, { texture: 'glitter', textureStrength: 1, textureScale: 1.2 }), bevel(0.5, 0.09, 0.06, 6), { scene: { fx: { sweep: { on: true, speed: 0.3, intensity: 50, color: '#fff3d0' }, lensGlow: { on: true, intensity: 0.9, color: '#fff1c9' }, bloom: { on: true, strength: 0.35 } } }, withScene: true }),
];

export const STYLE_GROUPS = ['Metallic', 'Luxury', 'Creative', 'Lighting'];

// ---------------- built-in materials ----------------
export interface MaterialDef { id: string; name: string; mat: Partial<MatSettings> }
const BASE_MATERIALS: MaterialDef[] = [
  { id: 'brushed', name: 'Brushed Metal', mat: metal('#c4c8cf', '#6b707a', '#9aa0aa', 0.34, { texture: 'brushed', textureStrength: 0.7, textureScale: 1.4, clearcoat: 0 }) },
  { id: 'carbon', name: 'Carbon Hex', mat: { faceColor: '#15161a', sideColor: '#08090b', rimColor: '#2a2c33', metalness: 0.3, roughness: 0.35, clearcoat: 1, texture: 'carbon', textureScale: 1.5, textureStrength: 1 } },
  { id: 'glitter', name: 'Glitter', mat: metal('#e8c7ff', '#8f5fbf', '#ffffff', 0.25, { texture: 'glitter', textureStrength: 1.2, textureScale: 1 }) },
  { id: 'diamond', name: 'Diamond', mat: metal('#eaf4ff', '#9fb6d6', '#ffffff', 0.08, { texture: 'diamond', textureStrength: 0.9, reflection: 2.2 }) },
  { id: 'water', name: 'Water Drops', mat: { faceColor: '#bfe8ff', sideColor: '#7fb8e0', rimColor: '#ffffff', metalness: 0.2, roughness: 0.05, clearcoat: 1, texture: 'water', textureStrength: 1, textureScale: 1.3, reflection: 2 } },
  { id: 'islamic', name: 'Islamic Geometric', mat: metal('#d9b25a', '#7a5a1b', '#f2d58a', 0.22, { texture: 'islamic', textureStrength: 1, textureScale: 1.2 }) },
  { id: 'foil', name: 'Metallic Foil', mat: metal('#e5e7eb', '#9ca3af', '#ffffff', 0.25, { texture: 'foil', textureStrength: 0.9, textureScale: 1.6 }) },
  { id: 'rough-gold', name: 'Rough Gold', mat: metal('#d9a93a', '#8a5a10', '#f0c868', 0.52, { texture: 'roughgold', textureStrength: 0.9, clearcoat: 0 }) },
  { id: 'polished-gold', name: 'Polished Gold', mat: metal('#ffcf5a', '#b9791b', '#fff0a8', 0.06, { texture: 'none', clearcoat: 0.5, reflection: 2 }) },
  { id: 'matte-gold', name: 'Matte Gold', mat: metal('#d8aa43', '#8a5a10', '#e8c366', 0.65, { texture: 'none', clearcoat: 0, reflection: 1 }) },
];

// ---------------- scenes ----------------
export interface SceneDef { id: string; name: string; scene: DeepPartial<SceneSettings> }
const bg = (type: SceneSettings['bg']['type'], color: string, color2: string, angle = 90) => ({ type, color, color2, angle });
const rig = (k: [number, string], f: [number, string], r: [number, string], b: [number, string]) => ({ key: L(k[0], k[1], [-6, 8, 10]), fill: L(f[0], f[1], [8, 2, 8]), rim: L(r[0], r[1], [7, 6, -6]), back: L(b[0], b[1], [-8, 5, -8]) });
const noFx = { bloom: { on: false }, neon: { on: false }, lensGlow: { on: false }, sweep: { on: false } };
const BASE_SCENES: SceneDef[] = [
  { id: 'black-luxury', name: 'Black Luxury Studio', scene: { name: 'Black Luxury Studio', bg: bg('radial', '#26211a', '#050505'), env: 'luxury', decor: 'none', floor: { type: 'glossy', color: '#0a0a0a', reflect: 0.55, roughness: 0.2 }, lights: rig([3.2, '#fff1d6'], [0.9, '#cfe0ff'], [2.6, '#ffd9a1'], [1.5, '#ffffff']) } },
  { id: 'dark-metal-room', name: 'Dark Metallic Room', scene: { name: 'Dark Metallic Room', bg: bg('gradient', '#3a3f47', '#0c0d0f'), env: 'dark', decor: 'none', floor: { type: 'glossy', color: '#1a1c20', reflect: 0.4, roughness: 0.3 }, lights: rig([3, '#ffffff'], [1, '#c7d6ec'], [2.5, '#ffffff'], [1.2, '#ffffff']) } },
  { id: 'golden-stage', name: 'Golden Luxury Stage', scene: { name: 'Golden Luxury Stage', bg: bg('radial', '#5b4113', '#0d0903'), env: 'luxury', decor: 'spotlight', decorColor: '#ffd27a', floor: { type: 'glossy', color: '#2a1c06', reflect: 0.5, roughness: 0.15 }, lights: rig([4, '#ffd9a0'], [0.8, '#ffe6b0'], [3, '#ffcf70'], [1.5, '#fff0c8']) } },
  { id: 'white-minimal', name: 'White Minimal Studio', scene: { name: 'White Minimal Studio', bg: bg('radial', '#ffffff', '#d6d9de'), env: 'white', decor: 'none', exposure: 1, floor: { type: 'shadow', color: '#ffffff', reflect: 0, roughness: 1 }, lights: rig([2.6, '#ffffff'], [1.6, '#ffffff'], [1.6, '#ffffff'], [1, '#ffffff']), shadow: { on: true, opacity: 0.35, softness: 6, contact: true, contactOpacity: 0.35 }, fx: noFx } },
  { id: 'marble-floor', name: 'Marble Reflection Floor', scene: { name: 'Marble Reflection Floor', bg: bg('gradient', '#4b525d', '#14171c'), env: 'studio', decor: 'none', floor: { type: 'marble', color: '#ffffff', reflect: 0.5, roughness: 0.12 }, lights: rig([3.2, '#ffffff'], [1, '#d8e6ff'], [2.4, '#ffffff'], [1.2, '#ffffff']) } },
  { id: 'black-glossy-floor', name: 'Black Glossy Floor', scene: { name: 'Black Glossy Floor', bg: bg('radial', '#1b1b1f', '#000000'), env: 'studio', decor: 'none', floor: { type: 'glossy', color: '#000000', reflect: 0.78, roughness: 0.04 }, lights: rig([3.4, '#ffffff'], [0.8, '#cfe0ff'], [3, '#ffffff'], [1.4, '#ffffff']) } },
  { id: 'neon-cyber-room', name: 'Neon Cyberpunk Room', scene: { name: 'Neon Cyberpunk Room', bg: bg('gradient', '#10062a', '#02010a'), env: 'neon', decor: 'cyber', decorColor: '#22d3ff', decorColor2: '#ff2bd6', floor: { type: 'glossy', color: '#07040f', reflect: 0.6, roughness: 0.08 }, lights: rig([1.6, '#b78bff'], [0.6, '#22d3ff'], [3.5, '#22d3ff'], [3, '#ff2bd6']), fx: { bloom: { on: true, strength: 0.4, radius: 0.55, threshold: 0.8 }, neon: { on: true, strength: 0.5, radius: 0.8, threshold: 0.88 } } } },
  { id: 'cinematic-spotlight', name: 'Cinematic Spotlight', scene: { name: 'Cinematic Spotlight', bg: bg('radial', '#2a2a2e', '#000000'), env: 'dark', decor: 'spotlight', decorColor: '#ffffff', exposure: 0.95, floor: { type: 'glossy', color: '#050506', reflect: 0.5, roughness: 0.1 }, lights: rig([5, '#ffffff'], [0.3, '#9fb4cf'], [3, '#ffffff'], [1, '#ffffff']), fx: { bloom: { on: true, strength: 0.3, radius: 0.6, threshold: 0.85 } } } },
  { id: 'abstract-3d', name: 'Abstract 3D Environment', scene: { name: 'Abstract 3D Environment', bg: bg('gradient', '#2b1055', '#0b3d6b', 45), env: 'crystal', decor: 'abstract', decorColor: '#ff6ac1', decorColor2: '#38bdf8', floor: { type: 'shadow', color: '#000000', reflect: 0, roughness: 1 }, lights: rig([3.2, '#ffffff'], [1.2, '#cfe8ff'], [2.6, '#ffd0f5'], [1.5, '#ffffff']) } },
  { id: 'shadow-catcher', name: 'Transparent Shadow Catcher', scene: { name: 'Transparent Shadow Catcher', bg: bg('transparent', '#000000', '#000000'), env: 'studio', decor: 'none', floor: { type: 'shadow', color: '#000000', reflect: 0, roughness: 1 }, lights: rig([3.2, '#ffffff'], [1, '#ffffff'], [2.4, '#ffffff'], [1.2, '#ffffff']), shadow: { on: true, opacity: 0.55, softness: 5, contact: true, contactOpacity: 0.5 }, fx: noFx } },
  { id: 'gold-podium', name: 'Luxury Gold Podium', scene: { name: 'Luxury Gold Podium', bg: bg('radial', '#2b2418', '#050403'), env: 'luxury', decor: 'stars', decorColor: '#ffe9a8', floor: { type: 'podium', color: '#d8a734', reflect: 0.2, roughness: 0.22 }, lights: rig([3.6, '#fff0d2'], [0.9, '#ffe6b0'], [3, '#ffd58a'], [1.5, '#ffffff']) } },
  { id: 'concrete-studio', name: 'Concrete Industrial Studio', scene: { name: 'Concrete Industrial Studio', bg: bg('gradient', '#8d8d8d', '#4a4a4a'), env: 'studio', decor: 'none', floor: { type: 'concrete', color: '#9a9893', reflect: 0.05, roughness: 0.9 }, lights: rig([3.2, '#fff4e6'], [1, '#d6e2f0'], [2.2, '#ffffff'], [1, '#ffffff']), shadow: { on: true, opacity: 0.7, softness: 4, contact: true, contactOpacity: 0.55 }, fx: noFx } },
  { id: 'gradient-infinity', name: 'Gradient Infinity Background', scene: { name: 'Gradient Infinity Background', bg: bg('gradient', '#667eea', '#764ba2', 135), env: 'white', decor: 'none', floor: { type: 'shadow', color: '#000000', reflect: 0, roughness: 1 }, lights: rig([3, '#ffffff'], [1.4, '#ffffff'], [2, '#ffffff'], [1.2, '#ffffff']), shadow: { on: true, opacity: 0.4, softness: 7, contact: true, contactOpacity: 0.35 }, fx: noFx } },
  { id: 'crystal-env', name: 'Crystal Environment', scene: { name: 'Crystal Environment', bg: bg('gradient', '#a1c4fd', '#4a6fa5'), env: 'crystal', decor: 'crystal', decorColor: '#9bdcff', decorColor2: '#ffb3f0', floor: { type: 'glossy', color: '#9cc3e6', reflect: 0.4, roughness: 0.08 }, lights: rig([3.2, '#ffffff'], [1.4, '#d8f0ff'], [3, '#ffffff'], [2, '#fff0fb']) } },
  { id: 'light-tunnel', name: 'Futuristic Light Tunnel', scene: { name: 'Futuristic Light Tunnel', bg: bg('radial', '#06061a', '#000000'), env: 'tunnel', decor: 'tunnel', decorColor: '#22d3ff', decorColor2: '#a855f7', floor: { type: 'glossy', color: '#04040c', reflect: 0.5, roughness: 0.08 }, lights: rig([2, '#b9c8ff'], [0.8, '#22d3ff'], [3.5, '#a855f7'], [3, '#22d3ff']), fx: { bloom: { on: true, strength: 0.4, radius: 0.55, threshold: 0.8 }, neon: { on: true, strength: 0.5, radius: 0.8, threshold: 0.88 } } } },
];

// ---------------- apply helpers ----------------
export function applyStyleToLayer(layer: Layer, s: StylePatch): Layer {
  const keepNormal = layer.mat.customNormal;
  const mat = merge(defaultMat(), s.mat ?? {}); if (keepNormal && !mat.customNormal) mat.customNormal = keepNormal;
  const geo = merge(defaultGeo(), s.geo ?? {});
  const deform = merge(defaultDeform(), s.deform ?? {});
  return { ...layer, mat, geo, deform, text: s.fontId ? { ...layer.text, fontId: s.fontId } : layer.text };
}
export function applySceneStyle(scene: SceneSettings, patch: DeepPartial<SceneSettings>, full = false): SceneSettings {
  return merge(full ? defaultScene() : scene, patch);
}
export function applyMaterialDef(layer: Layer, m: Partial<MatSettings>): Layer {
  return { ...layer, mat: merge(defaultMat(), m) };
}

export const findTemplate = (id: string) => TEMPLATES.find((t) => t.id === id);

export function makeDefaultProject(): ProjectData {
  const tpl = TEMPLATES[0];
  let main = newLayer('text', {
    name: 'ALG 3D DESIGN', pos: [0, 0.55, 0], rot: [3, -9, 0], styleId: tpl.id,
    text: { text: 'ALG 3D DESIGN', fontId: 'anton', size: 1.5, weight: 400, letterSpacing: 0.02 },
  });
  main = applyStyleToLayer(main, tpl);
  let sub = newLayer('text', {
    name: 'ALGAMMAL PRINT', pos: [0, -0.98, 0.1], rot: [3, -9, 0], styleId: 'champagne-gold',
    text: { text: 'ALGAMMAL PRINT', fontId: 'cinzel', size: 0.42, weight: 700, letterSpacing: 0.3 },
  });
  sub = applyStyleToLayer(sub, { mat: metal('#e8dcc0', '#a89368', '#fff6de', 0.2, { clearcoat: 0.4, reflection: 1.6 }), geo: bevel(0.2, 0.03, 0.014, 4, { smooth: 55 }) });
  const scene = merge(defaultScene(), tpl.scene);
  return { app: 'ALGAMMAL-3D-DESIGN-STUDIO', version: 1, name: 'Untitled Project', layers: [main, sub], scene, camera: defaultCamera(), customFonts: [] };
}

export const cloneProject = (p: ProjectData) => clone(p);

// 50 templates · 50 scenes · 50 built-in materials · 42 styles
export const TEMPLATES: StyleDef[] = [...BASE_TEMPLATES, ...EXTRA_TEMPLATES, ...MORE_TEMPLATES];
export const STYLES: StyleDef[] = [...BASE_STYLES, ...EXTRA_STYLES, ...MORE_STYLES];
export const MATERIALS: MaterialDef[] = [...BASE_MATERIALS, ...EXTRA_MATERIALS, ...MORE_MATERIALS];
export const SCENES: SceneDef[] = [...BASE_SCENES, ...EXTRA_SCENES, ...MORE_SCENES];
