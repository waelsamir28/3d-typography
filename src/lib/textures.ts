// Procedural PBR surface textures (normal + roughness maps), gradients, marble/concrete, sprites, backgrounds
import * as THREE from 'three';
import type { BgSettings, TextureId } from './types';

const N = 512;
function rng(seed: number) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

const latt = new Map<string, Float32Array>();
function noise2(u: number, v: number, px: number, py: number, seed = 1): number {
  const key = `${px}x${py}:${seed}`;
  let g = latt.get(key);
  if (!g) { const r = rng(seed * 977 + px * 31 + py); g = new Float32Array(px * py); for (let i = 0; i < g.length; i++) g[i] = r(); latt.set(key, g); }
  const x = u * px, y = v * py; const xi = Math.floor(x), yi = Math.floor(y); const fx = x - xi, fy = y - yi;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const x0 = ((xi % px) + px) % px, x1 = (x0 + 1) % px, y0 = ((yi % py) + py) % py, y1 = (y0 + 1) % py;
  const a = g[y0 * px + x0], b = g[y0 * px + x1], c = g[y1 * px + x0], d = g[y1 * px + x1];
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

type H = { data: Float32Array; w: number; h: number };
function field(w: number, h: number, fn: (x: number, y: number, u: number, v: number) => number): H {
  const data = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) data[y * w + x] = fn(x, y, x / w, y / h);
  return { data, w, h };
}

function toNormalCanvas(f: H, strength: number): HTMLCanvasElement {
  const { data, w, h } = f;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d')!; const img = ctx.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = data[y * w + ((x + 1) % w)] - data[y * w + ((x - 1 + w) % w)];
    const dy = data[((y + 1) % h) * w + x] - data[((y - 1 + h) % h) * w + x];
    let nx = -dx * strength, ny = dy * strength, nz = 1;
    const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
    const o = (y * w + x) * 4;
    img.data[o] = (nx * 0.5 + 0.5) * 255; img.data[o + 1] = (ny * 0.5 + 0.5) * 255; img.data[o + 2] = (nz * 0.5 + 0.5) * 255; img.data[o + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return c;
}
function toGrayCanvas(f: H, lo = 0, hi = 1): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = f.w; c.height = f.h;
  const ctx = c.getContext('2d')!; const img = ctx.createImageData(f.w, f.h);
  for (let i = 0; i < f.data.length; i++) { const v = (lo + (hi - lo) * Math.min(1, Math.max(0, f.data[i]))) * 255; img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v; img.data[i * 4 + 3] = 255; }
  ctx.putImageData(img, 0, 0);
  return c;
}
function canvasToField(c: HTMLCanvasElement): H {
  const ctx = c.getContext('2d')!; const d = ctx.getImageData(0, 0, c.width, c.height).data;
  const data = new Float32Array(c.width * c.height);
  for (let i = 0; i < data.length; i++) data[i] = d[i * 4] / 255;
  return { data, w: c.width, h: c.height };
}
function blurField(f: H, r: number): H {
  const { w, h } = f; const out = new Float32Array(f.data.length); const tmp = new Float32Array(f.data.length);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0; for (let k = -r; k <= r; k++) s += f.data[y * w + ((x + k + w) % w)]; tmp[y * w + x] = s / (2 * r + 1); }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0; for (let k = -r; k <= r; k++) s += tmp[((y + k + h) % h) * w + x]; out[y * w + x] = s / (2 * r + 1); }
  return { data: out, w, h };
}

function tex(c: HTMLCanvasElement, srgb = false): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  return t;
}

export interface PatternSet { normal: THREE.Texture; rough?: THREE.Texture; strengthMul: number }

function genHex(): H {
  const r = N / 12, hc = Math.sqrt(3) * r, Hh = Math.round(hc * 8);
  const c = document.createElement('canvas'); c.width = N; c.height = Hh;
  const ctx = c.getContext('2d')!; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, N, Hh);
  const hex = (cx: number, cy: number) => {
    ctx.save(); ctx.beginPath();
    for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3; const x = cx + Math.cos(a) * (r - 2.2), y = cy + Math.sin(a) * (r - 2.2); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
    ctx.closePath(); ctx.clip();
    const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, r); g.addColorStop(0, '#dcdcdc'); g.addColorStop(1, '#7a7a7a');
    ctx.fillStyle = g; ctx.fillRect(cx - r, cy - r, 2 * r, 2 * r);
    ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1.2;
    for (let k = -r; k < r; k += 3.2) { ctx.beginPath(); ctx.moveTo(cx - r, cy + k - r); ctx.lineTo(cx + r, cy + k + r); ctx.stroke(); }
    ctx.restore();
  };
  for (let col = 0; col < 8; col++) for (let row = 0; row < 8; row++) {
    const cx = col * 1.5 * r + r, cy = row * hc + (col % 2 ? hc / 2 : 0) + hc / 2;
    for (const dx of [-N, 0, N]) for (const dy of [-Hh, 0, Hh]) hex(cx + dx, cy + dy);
  }
  return canvasToField(c);
}
function genWater(): H {
  const c = document.createElement('canvas'); c.width = c.height = N;
  const ctx = c.getContext('2d')!; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, N, N);
  const r = rng(11);
  for (let i = 0; i < 260; i++) {
    const x = r() * N, y = r() * N, rad = 5 + r() * r() * 30;
    for (const dx of [-N, 0, N]) for (const dy of [-N, 0, N]) {
      const g = ctx.createRadialGradient(x + dx - rad * 0.2, y + dy - rad * 0.2, 0, x + dx, y + dy, rad);
      g.addColorStop(0, 'rgba(255,255,255,0.95)'); g.addColorStop(0.75, 'rgba(150,150,150,0.8)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x + dx, y + dy, rad, 0, 7); ctx.fill();
    }
  }
  return canvasToField(c);
}
function genIslamic(): H {
  const c = document.createElement('canvas'); c.width = c.height = N;
  const ctx = c.getContext('2d')!; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, N, N);
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 6; ctx.lineJoin = 'round'; ctx.filter = 'blur(1.2px)';
  const T = 128;
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    const cx = i * T + T / 2, cy = j * T + T / 2;
    for (const rot of [0, Math.PI / 4]) {
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot); ctx.strokeRect(-38, -38, 76, 76); ctx.restore();
    }
    ctx.beginPath(); ctx.arc(cx, cy, 20, 0, 7); ctx.stroke();
    ctx.beginPath(); for (let k = 0; k < 4; k++) { const a = (k * Math.PI) / 2 + Math.PI / 4; ctx.moveTo(cx + Math.cos(a) * 52, cy + Math.sin(a) * 52); ctx.lineTo(cx + Math.cos(a) * 90, cy + Math.sin(a) * 90); } ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx - T / 2, cy); ctx.lineTo(cx - 52, cy); ctx.moveTo(cx + 52, cy); ctx.lineTo(cx + T / 2, cy); ctx.moveTo(cx, cy - T / 2); ctx.lineTo(cx, cy - 52); ctx.moveTo(cx, cy + 52); ctx.lineTo(cx, cy + T / 2); ctx.stroke();
  }
  return canvasToField(c);
}

function worley(u: number, v: number, cells: number, pts: number[]): [number, number] {
  const gx = u * cells, gy = v * cells, cx = Math.floor(gx), cy = Math.floor(gy); let f1 = 9, f2 = 9;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const ix = (((cx + i) % cells) + cells) % cells, iy = (((cy + j) % cells) + cells) % cells;
    const d = Math.hypot(gx - (cx + i + pts[(iy * cells + ix) * 2]), gy - (cy + j + pts[(iy * cells + ix) * 2 + 1]));
    if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) f2 = d;
  }
  return [f1, f2];
}
const wpts = (cells: number, seed: number) => { const r = rng(seed); const a: number[] = []; for (let i = 0; i < cells * cells; i++) a.push(r(), r()); return a; };

const patternCache = new Map<string, PatternSet>();
export function getPattern(id: TextureId): PatternSet | null {
  if (id === 'none' || id === 'custom') return null;
  const hit = patternCache.get(id); if (hit) return hit;
  let ps: PatternSet;
  switch (id) {
    case 'brushed': {
      const f = field(N, N, (_x, _y, u, v) => 0.5 * noise2(u, v, 2, 256, 3) + 0.3 * noise2(u, v, 4, 128, 5) + 0.2 * noise2(u, v, 1, 512, 9));
      ps = { normal: tex(toNormalCanvas(f, 3.2)), rough: tex(toGrayCanvas(f, 0.55, 1.0)), strengthMul: 1 }; break;
    }
    case 'carbon': ps = { normal: tex(toNormalCanvas(blurField(genHex(), 1), 6)), strengthMul: 1 }; break;
    case 'glitter': {
      const r = rng(21); const cells = new Float32Array(256 * 256 * 3);
      for (let i = 0; i < 256 * 256; i++) { cells[i * 3] = r() - 0.5; cells[i * 3 + 1] = r() - 0.5; cells[i * 3 + 2] = r(); }
      const c = document.createElement('canvas'); c.width = c.height = N; const ctx = c.getContext('2d')!; const img = ctx.createImageData(N, N);
      const rc = document.createElement('canvas'); rc.width = rc.height = N; const rctx = rc.getContext('2d')!; const rimg = rctx.createImageData(N, N);
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const k = ((y >> 1) * 256 + (x >> 1)) * 3; let nx = cells[k] * 1.9, ny = cells[k + 1] * 1.9, nz = 1; const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
        const o = (y * N + x) * 4; img.data[o] = (nx * 0.5 + 0.5) * 255; img.data[o + 1] = (ny * 0.5 + 0.5) * 255; img.data[o + 2] = (nz * 0.5 + 0.5) * 255; img.data[o + 3] = 255;
        const rv = (0.35 + 0.65 * cells[k + 2]) * 255; rimg.data[o] = rimg.data[o + 1] = rimg.data[o + 2] = rv; rimg.data[o + 3] = 255;
      }
      ctx.putImageData(img, 0, 0); rctx.putImageData(rimg, 0, 0);
      ps = { normal: tex(c), rough: tex(rc), strengthMul: 1 }; break;
    }
    case 'diamond': {
      const T = 64;
      const f = field(N, N, (x, y) => { const u = (x % T) / T - 0.5, v = (y % T) / T - 0.5; const a = u + v, b = u - v; return 1 - Math.max(Math.abs(a), Math.abs(b)); });
      ps = { normal: tex(toNormalCanvas(f, 14)), strengthMul: 1 }; break;
    }
    case 'water': ps = { normal: tex(toNormalCanvas(blurField(genWater(), 1), 7)), strengthMul: 1 }; break;
    case 'islamic': ps = { normal: tex(toNormalCanvas(blurField(genIslamic(), 1), 6)), strengthMul: 1 }; break;
    case 'foil': {
      const f = field(N, N, (_x, _y, u, v) => { let s = 0, a = 1; for (const fr of [3, 6, 12, 24]) { s += a * (1 - Math.abs(2 * noise2(u, v, fr, fr, fr) - 1)); a *= 0.55; } return s * 0.6; });
      ps = { normal: tex(toNormalCanvas(f, 5)), rough: tex(toGrayCanvas(f, 0.5, 1)), strengthMul: 1 }; break;
    }
    case 'roughgold': {
      const f = field(N, N, (_x, _y, u, v) => 0.4 * noise2(u, v, 128, 128, 2) + 0.35 * noise2(u, v, 48, 48, 4) + 0.25 * noise2(u, v, 12, 12, 6));
      ps = { normal: tex(toNormalCanvas(f, 3.4)), rough: tex(toGrayCanvas(f, 0.6, 1)), strengthMul: 1 }; break;
    }
    case 'leather': { const P = wpts(36, 41); const f = field(N, N, (_x, _y, u, v) => { const [a, b] = worley(u, v, 36, P); return 0.55 * Math.min(1, (b - a) * 6) + 0.45 * noise2(u, v, 64, 64, 8); }); ps = { normal: tex(toNormalCanvas(blurField(f, 1), 4)), rough: tex(toGrayCanvas(f, 0.55, 1)), strengthMul: 1 }; break; }
    case 'crackle': { const P = wpts(7, 52); const f = field(N, N, (_x, _y, u, v) => { const [a, b] = worley(u, v, 7, P); return Math.min(1, (b - a) * 14) * 0.9 + 0.1 * noise2(u, v, 32, 32, 4); }); ps = { normal: tex(toNormalCanvas(blurField(f, 1), 7)), strengthMul: 1 }; break; }
    case 'scales': {
      const f = field(N, N, (x, y) => { const w = 64, h = 32; let best = 9; const r0 = Math.floor(y / h);
        for (let dr = -1; dr <= 1; dr++) { const row = r0 + dr, off = Math.abs(row) % 2 ? w / 2 : 0, c0 = Math.floor((x - off) / w);
          for (let dc = -1; dc <= 1; dc++) { const cx = (c0 + dc) * w + off + w / 2, cy = row * h + h * 0.5; const d = Math.hypot((x - cx) / (w * 0.56), (y - cy) / (w * 0.56)); if (d < best) best = d; } }
        return 1 - Math.min(1, best); });
      ps = { normal: tex(toNormalCanvas(blurField(f, 1), 6)), strengthMul: 1 }; break;
    }
    case 'knurl': { const f = field(N, N, (x, y) => (Math.sin((x + y) * Math.PI / 8) * 0.5 + 0.5) * (Math.sin((x - y) * Math.PI / 8) * 0.5 + 0.5)); ps = { normal: tex(toNormalCanvas(f, 9)), strengthMul: 1 }; break; }
    case 'sand': { const f = field(N, N, (_x, _y, u, v) => 0.6 * noise2(u, v, 170, 170, 3) + 0.4 * noise2(u, v, 85, 85, 5)); ps = { normal: tex(toNormalCanvas(f, 3)), rough: tex(toGrayCanvas(f, 0.65, 1)), strengthMul: 1 }; break; }
    case 'wood': { const f = field(N, N, (_x, _y, u, v) => { const w = noise2(u, v, 3, 3, 5) * 0.6 + noise2(u, v, 8, 40, 6) * 0.3; const rings = Math.sin((v * 18 + w * 6) * Math.PI * 2) * 0.5 + 0.5; return 0.6 * rings + 0.4 * noise2(u, v, 2, 300, 9); }); ps = { normal: tex(toNormalCanvas(blurField(f, 1), 3.5)), rough: tex(toGrayCanvas(f, 0.6, 1)), strengthMul: 1 }; break; }
    case 'ripple': { const f = field(N, N, (_x, _y, u, v) => 0.5 + 0.5 * Math.sin((u * 8 + 0.6 * Math.sin(v * Math.PI * 2 * 3)) * Math.PI * 2)); ps = { normal: tex(toNormalCanvas(f, 6)), strengthMul: 1 }; break; }
    case 'weave': { const f = field(N, N, (x, y) => { const c = 64, i = Math.floor(x / c), j = Math.floor(y / c), fx = (x % c) / c, fy = (y % c) / c; return (i + j) % 2 === 0 ? Math.pow(Math.sin(Math.PI * fy), 0.8) * (0.7 + 0.3 * Math.sin(Math.PI * fx)) : Math.pow(Math.sin(Math.PI * fx), 0.8) * (0.7 + 0.3 * Math.sin(Math.PI * fy)); }); ps = { normal: tex(toNormalCanvas(blurField(f, 1), 5)), strengthMul: 1 }; break; }
    case 'marble': {
      const f = field(N, N, (_x, _y, u, v) => {
        const w = 0.55 * noise2(u, v, 4, 4, 1) + 0.3 * noise2(u, v, 8, 8, 2) + 0.15 * noise2(u, v, 16, 16, 3);
        const vein = Math.abs(Math.sin((u * 3 + w * 4.2) * Math.PI * 2));
        return Math.pow(1 - vein, 8) * 0.8 + 0.2 * noise2(u, v, 48, 48, 5);
      });
      ps = { normal: tex(toNormalCanvas(blurField(f, 1), 3.4)), rough: tex(toGrayCanvas(f, 0.5, 1)), strengthMul: 1 }; break;
    }
    case 'circuit': {
      const f = field(N, N, (x, y) => {
        const g = 32; const ix = Math.floor(x / g), iy = Math.floor(y / g); const fx = (x % g) / g, fy = (y % g) / g;
        const r = rng(ix * 131 + iy * 17 + 7); const h = r(), v = r(), pad = r() > 0.7;
        let d = 9;
        if (h > 0.42) d = Math.min(d, Math.abs(fy - 0.5) * g);
        if (v > 0.42) d = Math.min(d, Math.abs(fx - 0.5) * g);
        if (pad) d = Math.min(d, Math.abs(Math.hypot((fx - 0.5) * g, (fy - 0.5) * g) - g * 0.24));
        return Math.max(0, 1 - d / 2.6);
      });
      ps = { normal: tex(toNormalCanvas(blurField(f, 0), 8)), rough: tex(toGrayCanvas(f, 0.45, 1)), strengthMul: 1 }; break;
    }
    case 'honeycomb': {
      const r = 26, hc = Math.sqrt(3) * r;
      const f = field(N, N, (x, y) => {
        let best = 9;
        const col0 = Math.floor(x / (1.5 * r));
        for (let dc = -1; dc <= 1; dc++) {
          const col = col0 + dc; const off = (col & 1) ? hc / 2 : 0;
          const cy0 = Math.floor((y - off) / hc);
          for (let dr = -1; dr <= 1; dr++) {
            const cy = (cy0 + dr) * hc + off; const cx = col * 1.5 * r;
            const d = Math.hypot(x - cx, y - cy); if (d < best) best = d;
          }
        }
        const edge = Math.abs(best - r * 0.78);
        return Math.max(0, 1 - edge / 4.5);
      });
      ps = { normal: tex(toNormalCanvas(blurField(f, 1), 7)), strengthMul: 1 }; break;
    }
    case 'camo': {
      const P1 = wpts(8, 71), P2 = wpts(11, 83), P3 = wpts(6, 97);
      const f = field(N, N, (_x, _y, u, v) => {
        const [a1] = worley(u, v, 8, P1), [a2] = worley(u, v, 11, P2), [a3] = worley(u, v, 6, P3);
        return Math.min(1, a1 * 1.3) * 0.5 + Math.min(1, a2 * 1.4) * 0.3 + Math.min(1, a3 * 1.2) * 0.2;
      });
      ps = { normal: tex(toNormalCanvas(blurField(f, 1), 4)), rough: tex(toGrayCanvas(f, 0.55, 1)), strengthMul: 1 }; break;
    }
    case 'topo': {
      const f = field(N, N, (_x, _y, u, v) => {
        const n = 0.55 * noise2(u, v, 4, 4, 11) + 0.3 * noise2(u, v, 9, 9, 12) + 0.15 * noise2(u, v, 20, 20, 13);
        const line = Math.abs(((n * 10) % 1 + 1) % 1 - 0.5);
        return Math.pow(1 - line * 2, 3);
      });
      ps = { normal: tex(toNormalCanvas(blurField(f, 1), 6)), rough: tex(toGrayCanvas(f, 0.4, 1)), strengthMul: 1 }; break;
    }
    default: { // hammered: worley dimples
      const cellsN = 12, r = rng(33); const pts: number[] = [];
      for (let i = 0; i < cellsN * cellsN; i++) pts.push(r(), r());
      const f = field(N, N, (_x, _y, u, v) => {
        const gx = u * cellsN, gy = v * cellsN; const cx = Math.floor(gx), cy = Math.floor(gy); let best = 9;
        for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
          const ix = (((cx + i) % cellsN) + cellsN) % cellsN, iy = (((cy + j) % cellsN) + cellsN) % cellsN;
          const px = cx + i + pts[(iy * cellsN + ix) * 2], py = cy + j + pts[(iy * cellsN + ix) * 2 + 1];
          const d = Math.hypot(gx - px, gy - py); if (d < best) best = d;
        }
        return 1 - Math.min(1, best);
      });
      ps = { normal: tex(toNormalCanvas(blurField(f, 1), 5)), strengthMul: 1 };
    }
  }
  patternCache.set(id, ps);
  return ps;
}
export const PATTERN_IDS: TextureId[] = ['brushed', 'carbon', 'glitter', 'diamond', 'water', 'islamic', 'foil', 'roughgold', 'hammered', 'leather', 'wood', 'scales', 'knurl', 'sand', 'crackle', 'ripple', 'weave', 'marble', 'circuit', 'honeycomb', 'camo', 'topo'];

const customCache = new Map<string, THREE.Texture>();
export function getCustomNormal(url: string, onLoad: () => void): THREE.Texture {
  let t = customCache.get(url);
  if (!t) {
    t = new THREE.TextureLoader().load(url, () => onLoad());
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace; t.anisotropy = 8;
    customCache.set(url, t);
  }
  return t;
}

const albedoCache = new Map<string, THREE.Texture>();
/** user-supplied texture image (photo / pattern) used as the surface colour map */
export function getCustomAlbedo(url: string, onLoad: () => void): THREE.Texture {
  let t = albedoCache.get(url);
  if (!t) {
    t = new THREE.TextureLoader().load(url, () => onLoad());
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    albedoCache.set(url, t);
  }
  return t;
}

const gradCache = new Map<string, THREE.CanvasTexture>();
export function gradientTexture(colors: string[], angle: number): THREE.CanvasTexture {
  const key = colors.join('|') + angle;
  let t = gradCache.get(key);
  if (t) return t;
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const ctx = c.getContext('2d')!;
  const a = (angle * Math.PI) / 180, dx = Math.cos(a) * 128, dy = Math.sin(a) * 128;
  const g = ctx.createLinearGradient(128 - dx, 128 - dy, 128 + dx, 128 + dy);
  colors.forEach((col, i) => g.addColorStop(i / (colors.length - 1), col));
  ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 256);
  t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  gradCache.set(key, t);
  return t;
}

let marble: THREE.CanvasTexture | null = null, concrete: THREE.CanvasTexture | null = null;
export function marbleTexture(): THREE.CanvasTexture {
  if (marble) return marble;
  const n = 512; const c = document.createElement('canvas'); c.width = c.height = n; const ctx = c.getContext('2d')!; const img = ctx.createImageData(n, n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const u = x / n, v = y / n;
    const w = 0.55 * noise2(u, v, 4, 4, 1) + 0.3 * noise2(u, v, 8, 8, 2) + 0.15 * noise2(u, v, 16, 16, 3);
    const vein = Math.abs(Math.sin((u * 3 + w * 4.2) * Math.PI * 2));
    const vv = Math.pow(1 - vein, 14); const vv2 = Math.pow(1 - Math.abs(Math.sin((v * 2 + w * 3.1 + 0.3) * Math.PI * 2)), 22);
    const base = 0.9 + 0.06 * noise2(u, v, 32, 32, 4);
    const k = Math.min(1, vv * 0.8 + vv2 * 0.5);
    const o = (y * n + x) * 4; const val = base * (1 - k * 0.62);
    img.data[o] = val * 245; img.data[o + 1] = val * 241; img.data[o + 2] = val * 232; img.data[o + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  marble = new THREE.CanvasTexture(c); marble.colorSpace = THREE.SRGBColorSpace; marble.wrapS = marble.wrapT = THREE.RepeatWrapping; marble.anisotropy = 8;
  return marble;
}
export function concreteTexture(): THREE.CanvasTexture {
  if (concrete) return concrete;
  const n = 512; const c = document.createElement('canvas'); c.width = c.height = n; const ctx = c.getContext('2d')!; const img = ctx.createImageData(n, n);
  const r = rng(77);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const u = x / n, v = y / n;
    let val = 0.5 * noise2(u, v, 6, 6, 1) + 0.3 * noise2(u, v, 24, 24, 2) + 0.2 * noise2(u, v, 96, 96, 3);
    if (r() > 0.9985) val *= 0.55;
    val = 0.42 + val * 0.4;
    const o = (y * n + x) * 4; img.data[o] = val * 255; img.data[o + 1] = val * 253; img.data[o + 2] = val * 250; img.data[o + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  concrete = new THREE.CanvasTexture(c); concrete.colorSpace = THREE.SRGBColorSpace; concrete.wrapS = concrete.wrapT = THREE.RepeatWrapping; concrete.anisotropy = 8;
  return concrete;
}

let glow: THREE.CanvasTexture | null = null, star: THREE.CanvasTexture | null = null, fade: THREE.CanvasTexture | null = null;
export function glowTexture(): THREE.CanvasTexture {
  if (glow) return glow;
  const c = document.createElement('canvas'); c.width = c.height = 128; const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,0.45)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
  glow = new THREE.CanvasTexture(c); glow.colorSpace = THREE.SRGBColorSpace; return glow;
}
export function starTexture(): THREE.CanvasTexture {
  if (star) return star;
  const c = document.createElement('canvas'); c.width = c.height = 128; const ctx = c.getContext('2d')!;
  ctx.translate(64, 64);
  for (const rot of [0, Math.PI / 2]) {
    ctx.save(); ctx.rotate(rot); ctx.scale(1, 0.045);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 62); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 62, 0, 7); ctx.fill(); ctx.restore();
  }
  const g2 = ctx.createRadialGradient(0, 0, 0, 0, 0, 20); g2.addColorStop(0, 'rgba(255,255,255,1)'); g2.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g2; ctx.beginPath(); ctx.arc(0, 0, 20, 0, 7); ctx.fill();
  star = new THREE.CanvasTexture(c); star.colorSpace = THREE.SRGBColorSpace; return star;
}
export function fadeTexture(): THREE.CanvasTexture {
  if (fade) return fade;
  const c = document.createElement('canvas'); c.width = c.height = 256; const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, '#fff'); g.addColorStop(0.55, '#aaa'); g.addColorStop(1, '#000');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 256);
  fade = new THREE.CanvasTexture(c); return fade;
}

function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath(); ctx.moveTo(x + rad, y); ctx.lineTo(x + w - rad, y); ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad); ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h); ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad); ctx.lineTo(x, y + rad); ctx.quadraticCurveTo(x, y, x + rad, y); ctx.closePath();
}
function poly(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, n: number, rot = 0) {
  ctx.beginPath();
  for (let i = 0; i < n; i++) { const a = rot + (i / n) * Math.PI * 2; const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
  ctx.closePath();
}

/** Draws the background including up to 4 gradient stops and a decorative pattern overlay. */
export function drawBackground(bg: BgSettings, w: number, h: number, img: HTMLImageElement | null): HTMLCanvasElement {
  w = Math.max(2, Math.round(w)); h = Math.max(2, Math.round(h));
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d')!;
  const stops = (bg.stops && bg.stops.length >= 2 ? bg.stops : null);
  const cols = stops ?? (bg.type === 'color' || bg.type === 'image' ? [bg.color] : [bg.color, bg.color2]);
  if (bg.type === 'gradient') {
    const a = (bg.angle * Math.PI) / 180; const dx = Math.cos(a) * w / 2, dy = Math.sin(a) * h / 2;
    const g = ctx.createLinearGradient(w / 2 - dx, h / 2 - dy, w / 2 + dx, h / 2 + dy);
    cols.forEach((col, i) => g.addColorStop(cols.length === 1 ? 0 : i / (cols.length - 1), col)); ctx.fillStyle = g;
  } else if (bg.type === 'radial') {
    const g = ctx.createRadialGradient(w / 2, h * 0.45, 0, w / 2, h * 0.45, Math.max(w, h) * 0.72);
    cols.forEach((col, i) => g.addColorStop(cols.length === 1 ? 0 : i / (cols.length - 1), col)); ctx.fillStyle = g;
  } else ctx.fillStyle = bg.color;
  ctx.fillRect(0, 0, w, h);

  if (bg.type === 'image' && img && img.width) {
    const s = bg.fit === 'cover' ? Math.max(w / img.width, h / img.height) : Math.min(w / img.width, h / img.height);
    const iw = img.width * s, ih = img.height * s;
    ctx.drawImage(img, (w - iw) / 2, (h - ih) / 2, iw, ih);
  }

  const pat = bg.pattern ?? 'none';
  if (pat !== 'none' && pat !== undefined) {
    const pc = bg.patternColor ?? '#ffffff';
    const po = bg.patternOpacity ?? 0.16;
    const sc = Math.max(0.2, bg.patternScale ?? 1);
    const M = Math.max(w, h);
    ctx.save(); ctx.globalAlpha = Math.max(0, Math.min(1, po)); ctx.strokeStyle = pc; ctx.fillStyle = pc; ctx.lineWidth = Math.max(1, M / 700);
    const u = M / 14 * sc; // base cell
    switch (pat) {
      case 'grid': case 'hex': {
        if (pat === 'hex') {
          const r = u * 0.34; const hx = Math.sqrt(3) * r; const rows = Math.ceil(h / (hx / 2)) + 2, colsN = Math.ceil(w / (1.5 * r)) + 2;
          for (let i = -2; i < colsN; i++) for (let j = -2; j < rows; j++) {
            const cx = i * 1.5 * r, cy = j * hx + (i % 2 ? hx / 2 : 0); poly(ctx, cx, cy, r * 0.92, 6, Math.PI / 6); ctx.stroke();
          }
        } else {
          ctx.beginPath();
          for (let x = 0; x <= w; x += u) { ctx.moveTo(x, 0); ctx.lineTo(x, h); }
          for (let y = 0; y <= h; y += u) { ctx.moveTo(0, y); ctx.lineTo(w, y); }
          ctx.stroke();
        }
        break;
      }
      case 'dots': {
        const step = u * 0.6, r = Math.max(1, step * 0.14);
        for (let row = 0, y = 0; y <= h + step; y += step * 0.85, row++) for (let x = (row % 2 ? step / 2 : 0) - step; x <= w + step; x += step) { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); }
        break;
      }
      case 'stripes': {
        const step = u * 0.45;
        ctx.beginPath();
        for (let x = -h; x <= w + h; x += step) { ctx.moveTo(x, 0); ctx.lineTo(x + h, h); }
        ctx.stroke();
        break;
      }
      case 'rays': {
        const cx = w / 2, cy = h * 0.45, n = 28, R = Math.hypot(w, h);
        for (let i = 0; i < n; i += 2) {
          const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2;
          ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a0) * R, cy + Math.sin(a0) * R); ctx.lineTo(cx + Math.cos(a1) * R, cy + Math.sin(a1) * R); ctx.closePath(); ctx.fill();
        }
        break;
      }
      case 'waves': {
        const n = 7, amp = h * 0.035 * sc;
        for (let i = 0; i <= n; i++) {
          const y0 = (i / n) * h;
          ctx.beginPath();
          for (let x = 0; x <= w; x += w / 48) {
            const y = y0 + Math.sin((x / w) * Math.PI * 2 * 2.5 * sc + i * 0.9) * amp;
            if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
        break;
      }
      case 'rings': {
        const cx = w / 2, cy = h * 0.5; const step = u * 0.42, R = Math.hypot(w, h) / 2 + step;
        for (let r = step; r <= R; r += step) { ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke(); }
        break;
      }
      case 'diamonds': {
        const step = u * 0.5;
        for (let y = 0, row = 0; y <= h + step; y += step * 0.7, row++) for (let x = (row % 2 ? step / 2 : 0) - step; x <= w + step; x += step) { poly(ctx, x, y, step * 0.34, 4, Math.PI / 4); ctx.stroke(); }
        break;
      }
      case 'noise': {
        const n = 2600;
        for (let i = 0; i < n; i++) { const x = Math.random() * w, y = Math.random() * h, r = Math.random() * (u * 0.035); ctx.globalAlpha = po * (0.3 + Math.random() * 0.7); ctx.beginPath(); ctx.fillStyle = Math.random() > 0.5 ? '#ffffff' : '#000000'; ctx.arc(x, y, Math.max(0.6, r), 0, 7); ctx.fill(); }
        break;
      }
      case 'bokeh': {
        const r0 = Math.random;
        for (let i = 0; i < 46; i++) {
          const x = r0() * w, y = r0() * h, r = (0.03 + r0() * 0.1) * Math.min(w, h) * sc;
          const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, pc); g.addColorStop(0.75, pc); g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.globalAlpha = po * (0.25 + r0() * 0.75); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
        }
        break;
      }
      case 'stars': {
        for (let i = 0; i < 260; i++) {
          const x = Math.random() * w, y = Math.random() * h, r = Math.random() * (u * 0.03) + 0.6;
          ctx.globalAlpha = po * (0.2 + Math.random() * 0.8); ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
          if (i % 9 === 0) { ctx.globalAlpha = po; ctx.beginPath(); ctx.moveTo(x - r * 4, y); ctx.lineTo(x + r * 4, y); ctx.moveTo(x, y - r * 4); ctx.lineTo(x, y + r * 4); ctx.stroke(); }
        }
        break;
      }
    }
    ctx.restore();
  }
  void rr;
  return c;
}
