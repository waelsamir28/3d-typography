// 50 one-click background presets — gradients, radials, neon, luxury, studio, patterns.
import type { BgSettings } from './types';

export interface BgDef {
  id: string;
  name: string;
  group: 'Studio' | 'Gradient' | 'Luxury' | 'Neon' | 'Pattern' | 'Minimal';
  bg: BgSettings;
}

const base = (p: Partial<BgSettings>): BgSettings => ({
  type: 'radial', color: '#1b1b22', color2: '#050507', angle: 90, image: null, fit: 'cover',
  pattern: 'none', patternColor: '#ffffff', patternOpacity: 0.16, patternScale: 1, ...p,
});

const g = (stops: string[], angle = 135, pat?: BgSettings['pattern'], pc = '#ffffff', po = 0.14, ps = 1): BgSettings =>
  base({ type: 'gradient', color: stops[0], color2: stops[stops.length - 1], stops, angle, pattern: pat ?? 'none', patternColor: pc, patternOpacity: po, patternScale: ps });
const r = (stops: string[], pat?: BgSettings['pattern'], pc = '#ffffff', po = 0.12, ps = 1): BgSettings =>
  base({ type: 'radial', color: stops[0], color2: stops[stops.length - 1], stops, pattern: pat ?? 'none', patternColor: pc, patternOpacity: po, patternScale: ps });

export const BACKGROUNDS: BgDef[] = [
  // ---------- Studio (8)
  { id: 'studio-midnight', name: 'Midnight Studio', group: 'Studio', bg: r(['#3a3324', '#12100c', '#040404']) },
  { id: 'studio-slate', name: 'Slate Studio', group: 'Studio', bg: r(['#4a5261', '#20242c', '#08090b']) },
  { id: 'studio-soft-gray', name: 'Soft Gray', group: 'Studio', bg: r(['#f2f3f5', '#c9ccd2', '#9ea2ab']) },
  { id: 'studio-pure-white', name: 'Pure White', group: 'Studio', bg: base({ type: 'color', color: '#ffffff' }) },
  { id: 'studio-charcoal', name: 'Charcoal', group: 'Studio', bg: r(['#2b2d31', '#18191c', '#0a0a0b']) },
  { id: 'studio-ivory', name: 'Ivory Paper', group: 'Studio', bg: g(['#fbf7ef', '#efe6d6', '#dfd2bb'], 160) },
  { id: 'studio-blueprint', name: 'Blueprint', group: 'Studio', bg: g(['#12325c', '#0a1c36', '#050d1b'], 120, 'grid', '#7fb2ff', 0.22, 1) },
  { id: 'studio-spotlight', name: 'Spotlight', group: 'Studio', bg: r(['#ffffff', '#c4c7cc', '#2c2d31']) },

  // ---------- Gradient (10)
  { id: 'grad-sunset', name: 'Sunset', group: 'Gradient', bg: g(['#ff7e5f', '#feb47b', '#6b2d5c'], 145) },
  { id: 'grad-ocean', name: 'Deep Ocean', group: 'Gradient', bg: g(['#00c9ff', '#0a6fb5', '#03163a'], 200) },
  { id: 'grad-aurora', name: 'Aurora', group: 'Gradient', bg: g(['#00f5a0', '#00d9f5', '#5b2be0'], 160) },
  { id: 'grad-peach', name: 'Peach Cream', group: 'Gradient', bg: g(['#ffe9d6', '#ffc9b5', '#e48c86'], 135) },
  { id: 'grad-lavender', name: 'Lavender Mist', group: 'Gradient', bg: g(['#e8dcff', '#b9a2f5', '#5b45a8'], 120) },
  { id: 'grad-ember', name: 'Ember', group: 'Gradient', bg: g(['#ffd36e', '#ff7a18', '#3a0a05'], 250) },
  { id: 'grad-mint', name: 'Fresh Mint', group: 'Gradient', bg: g(['#e7fff6', '#93e5c3', '#1d6f5a'], 160) },
  { id: 'grad-cotton', name: 'Cotton Candy', group: 'Gradient', bg: g(['#ffd1f0', '#b4a1ff', '#5b7cfa'], 135) },
  { id: 'grad-dusk', name: 'Dusk Blue', group: 'Gradient', bg: g(['#2b3a67', '#1b2444', '#0a0e1a'], 180) },
  { id: 'grad-sand', name: 'Desert Sand', group: 'Gradient', bg: g(['#f6e3c5', '#d9b47f', '#8c6234'], 150) },

  // ---------- Luxury (8)
  { id: 'lux-gold-foil', name: 'Gold Foil', group: 'Luxury', bg: r(['#f7dc8a', '#a3731c', '#2a1a05']) },
  { id: 'lux-obsidian', name: 'Obsidian Noir', group: 'Luxury', bg: r(['#202024', '#0d0d10', '#000000'], 'noise', '#ffffff', 0.05, 2) },
  { id: 'lux-velvet', name: 'Velvet Red', group: 'Luxury', bg: r(['#8f1020', '#4a0810', '#140205']) },
  { id: 'lux-emerald', name: 'Emerald Luxe', group: 'Luxury', bg: r(['#0f6b4a', '#073428', '#02120d']) },
  { id: 'lux-champagne', name: 'Champagne', group: 'Luxury', bg: g(['#fff4dc', '#e6c88a', '#8a6a35'], 140) },
  { id: 'lux-royal', name: 'Royal Purple', group: 'Luxury', bg: r(['#5b2a86', '#2a0f44', '#0b0414']) },
  { id: 'lux-platinum', name: 'Platinum', group: 'Luxury', bg: g(['#f4f6f8', '#bfc5cd', '#6f7681'], 170) },
  { id: 'lux-onyx-dots', name: 'Onyx Dots', group: 'Luxury', bg: r(['#1b1c20', '#0a0a0c', '#000000'], 'dots', '#d9b25c', 0.2, 1) },

  // ---------- Neon (8)
  { id: 'neon-cyber', name: 'Cyber Punk', group: 'Neon', bg: g(['#ff00c8', '#5b00ff', '#00e5ff'], 135, 'grid', '#ff4df0', 0.2, 1) },
  { id: 'neon-miami', name: 'Miami Night', group: 'Neon', bg: g(['#ff2e88', '#7a2cff', '#1d0d3a'], 160, 'stripes', '#00e5ff', 0.12, 1) },
  { id: 'neon-toxic', name: 'Toxic Green', group: 'Neon', bg: r(['#39ff88', '#0d3b24', '#020a06']) },
  { id: 'neon-laser', name: 'Laser Rays', group: 'Neon', bg: r(['#ff3b3b', '#2a0610', '#050103'], 'rays', '#ff9d5c', 0.16, 1) },
  { id: 'neon-ice', name: 'Neon Ice', group: 'Neon', bg: r(['#9df7ff', '#1b6fa8', '#04101c']) },
  { id: 'neon-violet', name: 'Violet Pulse', group: 'Neon', bg: r(['#b14dff', '#3a0f6b', '#0a0316'], 'rings', '#ffffff', 0.12, 1) },
  { id: 'neon-synth', name: 'Synthwave', group: 'Neon', bg: g(['#ff8a3d', '#ff2e88', '#2a0b5e', '#07021a'], 180, 'waves', '#ff77e1', 0.14, 1) },
  { id: 'neon-amber', name: 'Amber Glow', group: 'Neon', bg: r(['#ffb020', '#7a3a00', '#120600']) },

  // ---------- Pattern (10)
  { id: 'pat-grid', name: 'Tech Grid', group: 'Pattern', bg: r(['#1a2233', '#0b1018', '#04060a'], 'grid', '#5fa8ff', 0.22, 1) },
  { id: 'pat-dots', name: 'Polka Dots', group: 'Pattern', bg: g(['#fff4f4', '#ffd9dc', '#f7b8bf'], 150, 'dots', '#e2465a', 0.25, 1) },
  { id: 'pat-stripes', name: 'Candy Stripes', group: 'Pattern', bg: g(['#1b1b1f', '#111114', '#050506'], 135, 'stripes', '#d9b25c', 0.18, 1) },
  { id: 'pat-rays', name: 'Sunburst', group: 'Pattern', bg: r(['#ffe27a', '#ff9d2e', '#7a3a00'], 'rays', '#fff3c4', 0.22, 1) },
  { id: 'pat-waves', name: 'Ocean Waves', group: 'Pattern', bg: g(['#0f3f6b', '#0a2542', '#04101c'], 180, 'waves', '#67d8ff', 0.2, 1) },
  { id: 'pat-rings', name: 'Ripple Rings', group: 'Pattern', bg: r(['#2a1b3d', '#150d21', '#05030a'], 'rings', '#c39bff', 0.2, 1) },
  { id: 'pat-noise', name: 'Film Grain', group: 'Pattern', bg: r(['#3a3a3f', '#1a1a1d', '#08080a'], 'noise', '#ffffff', 0.1, 2) },
  { id: 'pat-bokeh', name: 'Bokeh Lights', group: 'Pattern', bg: r(['#3c1c5e', '#170a2c', '#050210'], 'bokeh', '#ffd27a', 0.45, 1) },
  { id: 'pat-stars', name: 'Star Field', group: 'Pattern', bg: r(['#101a3a', '#070b1c', '#010206'], 'stars', '#ffffff', 0.8, 1) },
  { id: 'pat-hex', name: 'Hex Mesh', group: 'Pattern', bg: r(['#182220', '#0a100f', '#020403'], 'hex', '#4fd1a5', 0.22, 1) },

  // ---------- Minimal / other (6)
  { id: 'min-diamonds', name: 'Diamond Weave', group: 'Minimal', bg: g(['#f7f7f7', '#e2e2e6', '#c6c6cc'], 135, 'diamonds', '#8e93a1', 0.16, 1) },
  { id: 'min-paper', name: 'Kraft Paper', group: 'Minimal', bg: g(['#e9d6b8', '#cfb68f', '#9c8160'], 170, 'noise', '#5b4631', 0.08, 2) },
  { id: 'min-clean-blue', name: 'Clean Blue', group: 'Minimal', bg: r(['#e9f2ff', '#b7cef0', '#7d9bc7']) },
  { id: 'min-blush', name: 'Blush', group: 'Minimal', bg: r(['#fff0f3', '#f5c6d0', '#d18b9c']) },
  { id: 'min-black-gold', name: 'Black & Gold', group: 'Minimal', bg: g(['#141310', '#0a0908', '#000000'], 135, 'diamonds', '#d9b25c', 0.12, 1) },
  { id: 'min-transparent', name: 'Transparent (PNG)', group: 'Minimal', bg: base({ type: 'transparent', color: '#000000', color2: '#000000' }) },
];

export const BG_GROUPS = ['Studio', 'Gradient', 'Luxury', 'Neon', 'Pattern', 'Minimal'] as const;
