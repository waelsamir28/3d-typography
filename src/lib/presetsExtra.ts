// Expansion pack: +10 templates, +10 styles, +10 materials, +10 scenes (pure settings, no images)
import type { DeepPartial, GeoSettings, MatSettings, SceneSettings } from './types';
import type { MaterialDef, SceneDef, StyleDef } from './presets';

const metal = (face: string, side: string, rim: string, rough = 0.15, extra: Partial<MatSettings> = {}): Partial<MatSettings> => ({
  faceColor: face, sideColor: side, rimColor: rim, metalness: 1, roughness: rough, clearcoat: 0.3, clearcoatRoughness: 0.08, reflection: 1.7, ...extra,
});
const L = (intensity: number, color: string, pos: [number, number, number], on = true) => ({ on, intensity, color, pos });
const bevel = (depth: number, bd: number, bs: number, seg: number, extra: Partial<GeoSettings> = {}): Partial<GeoSettings> => ({ depth, bevelDepth: bd, bevelSize: bs, bevelSegments: seg, ...extra });
const bg = (type: SceneSettings['bg']['type'], color: string, color2: string, angle = 90) => ({ type, color, color2, angle });
const rig = (k: [number, string], f: [number, string], r: [number, string], b: [number, string]) => ({ key: L(k[0], k[1], [-6, 8, 10]), fill: L(f[0], f[1], [8, 2, 8]), rim: L(r[0], r[1], [7, 6, -6]), back: L(b[0], b[1], [-8, 5, -8]) });
const noFx = { bloom: { on: false }, neon: { on: false }, lensGlow: { on: false }, sweep: { on: false } };
const neon = (c: string, extra: Partial<MatSettings> = {}): Partial<MatSettings> => ({ faceColor: '#ffffff', sideColor: c, rimColor: c, metalness: 0.1, roughness: 0.35, clearcoat: 0.3, emissive: c, emissiveIntensity: 1.6, sideGlow: 0.9, reflection: 1, ...extra });
const neonScene = (c1: string, c2: string): DeepPartial<SceneSettings> => ({
  env: 'neon', bg: { type: 'radial', color: '#14091f', color2: '#020106' },
  fx: { bloom: { on: true, strength: 0.45, radius: 0.55, threshold: 0.8 }, neon: { on: true, strength: 0.5, radius: 0.8, threshold: 0.88 } },
  lights: { rim: L(3.2, c1, [7, 6, -6]), back: L(2.4, c2, [-8, 5, -8]) },
});
const glow = (on: boolean, strength = 0.3, threshold = 0.85) => ({ bloom: { on, strength, radius: 0.5, threshold }, neon: { on: false }, lensGlow: { on: false }, sweep: { on: false } });

export const EXTRA_TEMPLATES: StyleDef[] = [
  { id: 'platinum-ice', name: 'PLATINUM ICE', group: 'template', desc: 'Frosted platinum · icy sheen · cool studio',
    mat: metal('#e6f0f8', '#9fb8cc', '#ffffff', 0.14, { texture: 'sand', textureStrength: 0.35, textureScale: 2, clearcoat: 0.5, reflection: 1.9, sheen: 0.3, sheenColor: '#cfe8ff', iridescence: 0.08, shine: 0.4 }),
    geo: bevel(0.55, 0.1, 0.07, 8, { smooth: 60 }),
    scene: { name: 'Platinum Ice', env: 'cool', bg: bg('gradient', '#2a3b52', '#0a1018'), decor: 'none', floor: { type: 'glossy', color: '#0a1220', reflect: 0.3, roughness: 0.12 }, lights: rig([3.4, '#eaf4ff'], [1.1, '#bcd8ff'], [3, '#cfe6ff'], [1.6, '#ffffff']), fx: glow(true, 0.2, 0.88) } },
  { id: 'emerald-luxury', name: 'EMERALD LUXURY', group: 'template', desc: 'Deep emerald lacquer · gold rim · jewel reflections',
    mat: { faceColor: '#0f9d58', sideColor: '#064e2f', rimColor: '#f5d36b', metalness: 0.85, roughness: 0.1, clearcoat: 1, clearcoatRoughness: 0.03, reflection: 2, specular: 1, shine: 0.5 },
    geo: bevel(0.55, 0.11, 0.08, 9, { smooth: 60 }),
    scene: { name: 'Emerald Luxury', env: 'luxury', bg: bg('radial', '#0f2a1e', '#020805'), decor: 'none', floor: { type: 'glossy', color: '#03110a', reflect: 0.3, roughness: 0.12 }, lights: rig([3.4, '#fff1d6'], [0.9, '#cfe8d6'], [3, '#ffe08a'], [1.4, '#ffffff']), fx: glow(true, 0.22, 0.88) } },
  { id: 'ruby-fire', name: 'RUBY FIRE', group: 'template', desc: 'Glossy ruby red · inner glow · hot rim light',
    mat: { faceColor: '#c1121f', sideColor: '#6a040f', rimColor: '#ff8a5c', metalness: 0.4, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.04, emissive: '#ff3b1d', emissiveIntensity: 0.45, sideGlow: 0.6, reflection: 2, sheen: 0.5, sheenColor: '#ff6b4a', shine: 0.6 },
    geo: bevel(0.7, 0.12, 0.08, 9, { smooth: 70, inflate: 0.25 }),
    scene: { name: 'Ruby Fire', env: 'warm', bg: bg('radial', '#3a0a0d', '#080102'), decor: 'none', floor: { type: 'glossy', color: '#12030a', reflect: 0.3, roughness: 0.1 }, lights: rig([3.2, '#ffd9c8'], [0.8, '#ffb3a1'], [3.5, '#ff6a3d'], [2, '#ff2a2a']), fx: glow(true, 0.4, 0.8) } },
  { id: 'carbon-racing', name: 'CARBON RACING', group: 'template', desc: 'Carbon weave · clearcoat · red racing rim',
    mat: { faceColor: '#17181c', sideColor: '#0a0b0d', rimColor: '#e11d2e', metalness: 0.35, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.03, texture: 'carbon', textureScale: 1.6, textureStrength: 1.1, reflection: 1.8, anisotropy: 0.6 },
    geo: bevel(0.6, 0.05, 0.04, 3, { edgeStyle: 'chamfer', smooth: 30 }),
    scene: { name: 'Carbon Racing', env: 'dark', bg: bg('gradient', '#1d1d22', '#050506'), decor: 'none', floor: { type: 'glossy', color: '#0b0b0d', reflect: 0.3, roughness: 0.1 }, lights: rig([3.6, '#ffffff'], [0.8, '#cfe0ff'], [4.5, '#ff2a3a'], [1.5, '#ffffff']), fx: glow(true, 0.2, 0.9) } },
  { id: 'black-gold-royal', name: 'BLACK GOLD ROYAL', group: 'template', desc: 'Piano-black faces · solid gold walls · spotlight',
    mat: { faceColor: '#08080a', sideColor: '#d4a017', rimColor: '#ffe08a', metalness: 0.9, roughness: 0.07, clearcoat: 1, clearcoatRoughness: 0.02, reflection: 2.3, shine: 0.7 },
    geo: bevel(0.65, 0.13, 0.09, 10, { smooth: 75 }),
    scene: { name: 'Black Gold Royal', env: 'luxury', bg: bg('radial', '#241d10', '#030302'), decor: 'spotlight', decorColor: '#ffd98a', floor: { type: 'glossy', color: '#050403', reflect: 0.32, roughness: 0.1 }, lights: rig([4, '#fff0d2'], [0.8, '#ffe6b0'], [3.5, '#ffd58a'], [1.6, '#ffffff']), fx: { bloom: { on: true, strength: 0.25, radius: 0.5, threshold: 0.88 }, neon: { on: false }, lensGlow: { on: true, intensity: 0.6, color: '#ffe9b5' }, sweep: { on: false } } } },
  { id: 'hologram-chrome', name: 'HOLOGRAM CHROME', group: 'template', desc: 'Iridescent chrome · rainbow gradient · animated shine',
    mat: metal('#e8ecff', '#9aa4d8', '#ffffff', 0.04, { iridescence: 1, reflection: 2.4, clearcoat: 0.8, gradientOn: true, gradient: ['#8be9ff', '#ff9bf0', '#fff59b'], gradientAngle: 35, shine: 0.5 }),
    geo: bevel(0.5, 0.13, 0.09, 10, { smooth: 80, inflate: 0.3 }),
    scene: { name: 'Hologram Chrome', env: 'neon', bg: bg('gradient', '#1b1040', '#05030f', 120), decor: 'none', floor: { type: 'glossy', color: '#07041a', reflect: 0.35, roughness: 0.08 }, lights: rig([3, '#e6dcff'], [0.9, '#9fb8ff'], [3.5, '#6ae3ff'], [2.5, '#ff6ae0']), fx: { bloom: { on: true, strength: 0.35, radius: 0.55, threshold: 0.85 }, neon: { on: false }, lensGlow: { on: true, intensity: 0.5, color: '#dfe9ff' }, sweep: { on: true, speed: 0.3, intensity: 60, color: '#eef2ff' } } } },
  { id: 'frozen-ice', name: 'FROZEN ICE', group: 'template', desc: 'Cracked glacial glass · dispersion · frosty casing',
    mat: { faceColor: '#dff4ff', sideColor: '#a9dcf5', rimColor: '#ffffff', metalness: 0, roughness: 0.18, transmission: 0.92, ior: 1.31, thickness: 1.6, clearcoat: 0.8, clearcoatRoughness: 0.05, reflection: 2, specular: 1, texture: 'crackle', textureScale: 2, textureStrength: 0.45, tint: '#a8e0ff', tintDistance: 2.2, dispersion: 1.2, sheen: 0.4, sheenColor: '#e6f6ff' },
    geo: bevel(0.6, 0.12, 0.08, 8, { smooth: 40, relief: 0.35, reliefScale: 1.2, casing: true, casingThickness: 0.025, casingColor: '#d6f1ff', casingOpacity: 0.2 }),
    scene: { name: 'Frozen Ice', env: 'cool', bg: bg('gradient', '#8fbbe0', '#0e2236'), decor: 'none', floor: { type: 'glossy', color: '#0d2236', reflect: 0.3, roughness: 0.08 }, lights: rig([3.4, '#ffffff'], [1.4, '#d8f0ff'], [3, '#ffffff'], [2, '#cfeaff']), fx: glow(true, 0.2, 0.9) } },
  { id: 'lava-magma', name: 'LAVA MAGMA', group: 'template', desc: 'Glowing molten surface · displaced rock geometry',
    mat: { faceColor: '#ff6a1a', sideColor: '#1a0d08', rimColor: '#ff3b0a', metalness: 0.1, roughness: 0.55, emissive: '#ff4a0a', emissiveIntensity: 1.6, sideGlow: 0.35, clearcoat: 0, texture: 'hammered', textureScale: 1.4, textureStrength: 1.3, reflection: 0.7 },
    geo: bevel(0.75, 0.07, 0.05, 4, { smooth: 30, relief: 0.9, reliefScale: 1.6, inflate: 0.15 }),
    scene: { name: 'Lava Magma', env: 'warm', bg: bg('radial', '#3a0e05', '#050101'), decor: 'none', floor: { type: 'glossy', color: '#0a0302', reflect: 0.2, roughness: 0.2 }, lights: rig([2.2, '#ff9a5a'], [0.5, '#ff7a3a'], [4, '#ff3b0a'], [2.5, '#ff2a00']), fx: { bloom: { on: true, strength: 0.55, radius: 0.7, threshold: 0.7 }, neon: { on: true, strength: 0.5, radius: 0.8, threshold: 0.88 }, lensGlow: { on: false }, sweep: { on: false } } } },
  { id: 'retro-marquee', name: 'RETRO MARQUEE', group: 'template', desc: 'Vintage long-shadow extrusion · cream & red',
    mat: { faceColor: '#fff1c9', sideColor: '#e63946', rimColor: '#fff8e6', metalness: 0, roughness: 0.5, clearcoat: 0.2, reflection: 0.5 },
    geo: { depth: 1.0, edgeStyle: 'sharp', smooth: 25, leanX: 0.4, leanY: -0.32 }, deform: { skew: -8 },
    scene: { name: 'Retro Marquee', env: 'warm', exposure: 1, bg: bg('gradient', '#f4a261', '#6d2e46'), decor: 'none', floor: { type: 'shadow', color: '#000000', reflect: 0, roughness: 1 }, lights: rig([2.8, '#fff4e0'], [1.2, '#ffd9b0'], [1.8, '#ffffff'], [1, '#ffffff']), shadow: { on: true, opacity: 0.5, softness: 5, contact: true, contactOpacity: 0.4 }, fx: noFx } },
  { id: 'soft-clay', name: 'SOFT CLAY', group: 'template', desc: 'Matte puffy clay · velvet sheen · pastel studio',
    mat: { faceColor: '#f7b7c8', sideColor: '#e898ae', rimColor: '#ffd6e0', metalness: 0, roughness: 0.78, clearcoat: 0, reflection: 0.4, specular: 0.3, sheen: 0.8, sheenColor: '#ffe3ec', sheenRoughness: 0.7 },
    geo: bevel(0.75, 0.2, 0.14, 10, { inflate: 1.3, smooth: 95 }),
    scene: { name: 'Soft Clay', env: 'white', exposure: 1, bg: bg('gradient', '#fdf0e6', '#f2c6d2', 80), decor: 'none', floor: { type: 'glossy', color: '#fbe3ea', reflect: 0.1, roughness: 0.4 }, lights: rig([2.8, '#ffffff'], [1.5, '#ffe8f0'], [1.8, '#ffffff'], [1.2, '#ffffff']), shadow: { on: true, opacity: 0.35, softness: 8, contact: true, contactOpacity: 0.3 }, fx: noFx } },
];

export const EXTRA_STYLES: StyleDef[] = [
  { id: 'anodized-blue', name: 'Anodized Blue', group: 'Metallic', mat: metal('#2f6df6', '#1b3f94', '#8fb4ff', 0.22, { anisotropy: 0.7, iridescence: 0.25, clearcoat: 0.2, texture: 'brushed', textureStrength: 0.4, reflection: 1.8 }), geo: bevel(0.55, 0.06, 0.045, 4) },
  { id: 'copper-patina', name: 'Copper Patina', group: 'Metallic', mat: metal('#b87333', '#2a5d4f', '#5fb69a', 0.45, { texture: 'roughgold', textureStrength: 1, clearcoat: 0, reflection: 1.2 }), geo: bevel(0.6, 0.06, 0.045, 4, { relief: 0.25 }) },
  { id: 'pearl-gold', name: 'Pearl Gold', group: 'Luxury', mat: { faceColor: '#f4e3b8', sideColor: '#c9a64a', rimColor: '#fff8e1', metalness: 0.65, roughness: 0.2, clearcoat: 0.8, clearcoatRoughness: 0.05, sheen: 1, sheenColor: '#fff0c9', sheenRoughness: 0.3, iridescence: 0.2, reflection: 1.8 }, geo: bevel(0.5, 0.1, 0.07, 8) },
  { id: 'emerald-gold', name: 'Emerald & Gold', group: 'Luxury', mat: { faceColor: '#0b8a4b', sideColor: '#c9a227', rimColor: '#ffe08a', metalness: 0.9, roughness: 0.1, clearcoat: 1, reflection: 2, gradientOn: true, gradient: ['#26d07c', '#0b8a4b', '#04452a'], gradientAngle: 90 }, geo: bevel(0.55, 0.11, 0.08, 9) },
  { id: 'plastic-toy', name: 'Plastic Toy', group: 'Creative', mat: { faceColor: '#ffcc00', sideColor: '#f59e0b', rimColor: '#fff1a8', metalness: 0, roughness: 0.22, clearcoat: 0.9, clearcoatRoughness: 0.08, reflection: 1.1, shine: 0.6 }, geo: bevel(0.7, 0.14, 0.1, 8, { smooth: 85, inflate: 0.4 }) },
  { id: 'chocolate', name: 'Chocolate', group: 'Creative', mat: { faceColor: '#4a2511', sideColor: '#2c1408', rimColor: '#7a4a2b', metalness: 0, roughness: 0.32, clearcoat: 0.8, clearcoatRoughness: 0.1, sheen: 0.5, sheenColor: '#a46a3c', reflection: 1.1 }, geo: bevel(0.7, 0.16, 0.11, 9, { smooth: 85, inflate: 0.5 }) },
  { id: 'stone-relief', name: 'Stone Relief', group: 'Creative', mat: { faceColor: '#a39e93', sideColor: '#6b675e', rimColor: '#c2bdb0', metalness: 0, roughness: 0.9, texture: 'sand', textureScale: 3, textureStrength: 1.2, reflection: 0.3, clearcoat: 0 }, geo: bevel(0.8, 0.05, 0.04, 3, { smooth: 30, relief: 1, reliefScale: 1.4 }) },
  { id: 'ice-cube', name: 'Ice Cube', group: 'Creative', mat: { faceColor: '#e6f7ff', sideColor: '#bde7ff', rimColor: '#ffffff', metalness: 0, roughness: 0.06, transmission: 0.95, ior: 1.31, thickness: 1.4, clearcoat: 1, dispersion: 1.5, tint: '#bfe9ff', tintDistance: 3, reflection: 2 }, geo: bevel(0.7, 0.12, 0.09, 8, { smooth: 50, relief: 0.25 }) },
  { id: 'plasma-purple', name: 'Plasma Purple', group: 'Lighting', mat: neon('#b14dff', { emissiveIntensity: 1.8 }), geo: bevel(0.3, 0.1, 0.08, 6, { inflate: 0.25 }), scene: neonScene('#b14dff', '#00d0ff'), withScene: true },
  { id: 'sunset-glow', name: 'Sunset Glow', group: 'Lighting', mat: { faceColor: '#fff1e6', sideColor: '#ff5e62', rimColor: '#ffb36b', gradientOn: true, gradient: ['#ffd36b', '#ff7a59', '#c13584'], gradientAngle: 90, metalness: 0.1, roughness: 0.35, emissive: '#ff7a59', emissiveIntensity: 1, sideGlow: 0.8, reflection: 1.2 }, geo: bevel(0.35, 0.1, 0.08, 6, { inflate: 0.3 }),
    scene: { env: 'warm', bg: bg('gradient', '#2b0f3a', '#050208'), fx: { bloom: { on: true, strength: 0.45, radius: 0.6, threshold: 0.8 }, neon: { on: false } }, lights: { rim: L(3.2, '#ff7a59', [7, 6, -6]), back: L(2.4, '#c13584', [-8, 5, -8]) } }, withScene: true },
];

export const EXTRA_MATERIALS: MaterialDef[] = [
  { id: 'leather', name: 'Black Leather', mat: { faceColor: '#1c1512', sideColor: '#0d0a08', rimColor: '#3a2d25', metalness: 0, roughness: 0.6, clearcoat: 0.15, texture: 'leather', textureScale: 1.2, textureStrength: 1.1, sheen: 0.4, sheenColor: '#5a4638', reflection: 0.6 } },
  { id: 'wood', name: 'Walnut Wood', mat: { faceColor: '#8a5a34', sideColor: '#4a2f1a', rimColor: '#b07a4a', metalness: 0, roughness: 0.5, clearcoat: 0.35, texture: 'wood', textureScale: 1.2, textureStrength: 0.8, reflection: 0.7 } },
  { id: 'scales', name: 'Dragon Scales', mat: metal('#2e8b57', '#14452c', '#7fe0a8', 0.3, { metalness: 0.7, texture: 'scales', textureStrength: 1.2, textureScale: 1.4, clearcoat: 0.6 }) },
  { id: 'knurl', name: 'Knurled Steel', mat: metal('#c0c4cb', '#6b7078', '#e5e8ec', 0.32, { texture: 'knurl', textureStrength: 1, textureScale: 2, clearcoat: 0, anisotropy: 0.4 }) },
  { id: 'sandblast', name: 'Sandblasted Titanium', mat: metal('#9ea3ab', '#555a62', '#c3c8d0', 0.55, { texture: 'sand', textureStrength: 0.9, textureScale: 3, clearcoat: 0, reflection: 1.2 }) },
  { id: 'crackle', name: 'Crackle Porcelain', mat: { faceColor: '#f4f1ea', sideColor: '#d8d2c4', rimColor: '#ffffff', metalness: 0, roughness: 0.15, clearcoat: 1, clearcoatRoughness: 0.04, texture: 'crackle', textureStrength: 0.5, textureScale: 1.6, reflection: 1.4 } },
  { id: 'ripple', name: 'Liquid Ripple', mat: metal('#d8e2f0', '#8a9ab4', '#ffffff', 0.05, { texture: 'ripple', textureStrength: 0.9, textureScale: 1.2, reflection: 2.2, iridescence: 0.2 }) },
  { id: 'weave', name: 'Gold Weave', mat: metal('#d9a93a', '#7a5210', '#f2cf6b', 0.28, { texture: 'weave', textureStrength: 1, textureScale: 1.6, clearcoat: 0.4 }) },
  { id: 'hammered-copper', name: 'Hammered Copper', mat: metal('#c9743c', '#6a3414', '#e8955a', 0.3, { texture: 'hammered', textureStrength: 1.1, textureScale: 1.3, clearcoat: 0.25 }) },
  { id: 'pearl-satin', name: 'Pearl Satin', mat: { faceColor: '#f1ede4', sideColor: '#d6cfc0', rimColor: '#ffffff', metalness: 0.35, roughness: 0.3, clearcoat: 0.5, sheen: 1, sheenColor: '#ffffff', sheenRoughness: 0.25, iridescence: 0.35, reflection: 1.5 } },
];

export const EXTRA_SCENES: SceneDef[] = [
  { id: 'sunset-studio', name: 'Sunset Gradient Studio', scene: { name: 'Sunset Gradient Studio', bg: bg('gradient', '#ff9a56', '#3a1a5e'), env: 'warm', decor: 'none', floor: { type: 'glossy', color: '#2a1030', reflect: 0.4, roughness: 0.1 }, lights: rig([3, '#ffe2c6'], [1.2, '#ffb3a1'], [3, '#ffd0a0'], [1.5, '#ff8fb0']), fx: glow(true, 0.25, 0.88) } },
  { id: 'deep-space', name: 'Deep Space Nebula', scene: { name: 'Deep Space Nebula', bg: bg('radial', '#1a1048', '#02010a'), env: 'dark', decor: 'stars', decorColor: '#bcd0ff', floor: { type: 'none', color: '#000000', reflect: 0, roughness: 1 }, lights: rig([2.6, '#cfd8ff'], [0.8, '#8fa0ff'], [3.2, '#a78bfa'], [2, '#38bdf8']), fx: glow(true, 0.35, 0.8) } },
  { id: 'emerald-velvet', name: 'Emerald Velvet Room', scene: { name: 'Emerald Velvet Room', bg: bg('radial', '#0f3a28', '#010603'), env: 'luxury', decor: 'none', floor: { type: 'glossy', color: '#031a10', reflect: 0.35, roughness: 0.12 }, lights: rig([3.2, '#e8ffe9'], [0.9, '#bfffd6'], [3, '#ffe08a'], [1.4, '#ffffff']), fx: glow(true, 0.2, 0.9) } },
  { id: 'royal-curtain', name: 'Royal Red Curtain', scene: { name: 'Royal Red Curtain', bg: bg('radial', '#7a0f1c', '#150207'), env: 'warm', decor: 'spotlight', decorColor: '#ffd0a0', floor: { type: 'glossy', color: '#1a0408', reflect: 0.4, roughness: 0.1 }, lights: rig([4, '#ffe0c2'], [0.8, '#ffb3a1'], [3, '#ffcf99'], [1.5, '#ffffff']), fx: glow(true, 0.25, 0.88) } },
  { id: 'ice-cave', name: 'Ice Cave', scene: { name: 'Ice Cave', bg: bg('gradient', '#cfe9ff', '#2a5b86'), env: 'cool', decor: 'crystal', decorColor: '#9fdcff', decorColor2: '#e6f6ff', floor: { type: 'glossy', color: '#a9d4f0', reflect: 0.4, roughness: 0.08 }, lights: rig([3.4, '#ffffff'], [1.3, '#d8f0ff'], [3, '#ffffff'], [2, '#cfeaff']), fx: noFx } },
  { id: 'pastel-dream', name: 'Pastel Dream', scene: { name: 'Pastel Dream', bg: bg('gradient', '#ffd1dc', '#c7d2fe', 120), env: 'white', decor: 'none', floor: { type: 'shadow', color: '#000000', reflect: 0, roughness: 1 }, lights: rig([2.8, '#ffffff'], [1.6, '#ffffff'], [1.8, '#ffffff'], [1.2, '#ffffff']), shadow: { on: true, opacity: 0.3, softness: 8, contact: true, contactOpacity: 0.3 }, fx: noFx } },
  { id: 'midnight-blue', name: 'Midnight Blue Studio', scene: { name: 'Midnight Blue Studio', bg: bg('radial', '#14264f', '#02040c'), env: 'cool', decor: 'none', floor: { type: 'glossy', color: '#050b1c', reflect: 0.5, roughness: 0.08 }, lights: rig([3, '#dfe9ff'], [1, '#9fb8ff'], [3, '#7aa2ff'], [1.5, '#ffffff']), fx: glow(true, 0.25, 0.88) } },
  { id: 'matrix-grid', name: 'Matrix Grid Horizon', scene: { name: 'Matrix Grid Horizon', bg: bg('gradient', '#001a0d', '#000000'), env: 'cool', decor: 'cyber', decorColor: '#22ff88', decorColor2: '#00cc66', floor: { type: 'glossy', color: '#00080a', reflect: 0.5, roughness: 0.08 }, lights: rig([1.6, '#b6ffd6'], [0.6, '#22ff88'], [3.5, '#22ff88'], [2.5, '#00ffd0']), fx: { bloom: { on: true, strength: 0.45, radius: 0.55, threshold: 0.8 }, neon: { on: true, strength: 0.5, radius: 0.8, threshold: 0.88 } } } },
  { id: 'chrome-void', name: 'Chrome Void', scene: { name: 'Chrome Void', bg: bg('radial', '#f2f4f7', '#8b93a1'), env: 'white', decor: 'none', floor: { type: 'glossy', color: '#dfe3e8', reflect: 0.75, roughness: 0.02 }, lights: rig([2.6, '#ffffff'], [1.6, '#ffffff'], [1.8, '#ffffff'], [1.2, '#ffffff']), fx: noFx } },
  { id: 'volcano-glow', name: 'Volcano Glow', scene: { name: 'Volcano Glow', bg: bg('radial', '#4a1206', '#060101'), env: 'warm', decor: 'stars', decorColor: '#ff7a3a', floor: { type: 'glossy', color: '#120403', reflect: 0.35, roughness: 0.12 }, lights: rig([2.4, '#ffb27a'], [0.6, '#ff7a3a'], [4, '#ff4a1a'], [2.5, '#ff2a00']), fx: glow(true, 0.45, 0.8) } },
];
