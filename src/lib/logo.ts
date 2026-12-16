// Logo → 3D: turns a transparent PNG/WebP/SVG logo into real extruded geometry (silhouette tracing → shapes)
// so a logo can be treated exactly like 3D text (bevel, inflate, deformations, PBR materials, lighting, export).
import * as THREE from 'three';
import type { LogoSettings } from './types';

const imgCache = new Map<string, HTMLImageElement>();
const imgPending = new Map<string, Promise<HTMLImageElement | null>>();
const shapeCache = new Map<string, THREE.Shape[]>();
const texCache = new Map<string, THREE.Texture>();

/** short, stable cache key for a (possibly very large) data-URL — never hashes every character */
export function srcHash(src: string | null | undefined): string {
  if (!src) return '';
  let h = 2166136261;
  const step = Math.max(1, Math.floor(src.length / 4096));
  for (let i = 0; i < src.length; i += step) { h ^= src.charCodeAt(i); h = Math.imul(h, 16777619); }
  return `${src.length}:${(h >>> 0).toString(36)}:${src.slice(-28)}`;
}

export function loadLogoImage(src: string): Promise<HTMLImageElement | null> {
  const hit = imgCache.get(src);
  if (hit) return Promise.resolve(hit);
  const pend = imgPending.get(src);
  if (pend) return pend;
  const p = new Promise<HTMLImageElement | null>((res) => {
    const img = new Image();
    img.onload = () => { imgCache.set(src, img); imgPending.delete(src); res(img); };
    img.onerror = () => { imgPending.delete(src); res(null); };
    img.src = src;
  });
  imgPending.set(src, p);
  return p;
}

/** cached image, or null (starts loading and calls onReady afterwards) */
export function getLogoImage(src: string, onReady?: () => void): HTMLImageElement | null {
  const hit = imgCache.get(src);
  if (hit) return hit;
  if (onReady && !imgPending.has(src)) {
    loadLogoImage(src).then((img) => { if (img) onReady(); });
  }
  return null;
}

const texPending = new Map<string, Promise<THREE.Texture | null>>();

/** Texture for a logo artwork — always resolves once the image is decoded (never marked dirty without image data). */
export function logoTextureAsync(src: string): Promise<THREE.Texture | null> {
  const hit = texCache.get(src);
  if (hit) return Promise.resolve(hit);
  const pend = texPending.get(src);
  if (pend) return pend;
  const p = loadLogoImage(src).then((img) => {
    texPending.delete(src);
    if (!img) return null;
    let t = texCache.get(src);
    if (!t) {
      t = new THREE.Texture(img);
      t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.needsUpdate = true;
      texCache.set(src, t);
    }
    return t;
  });
  texPending.set(src, p);
  return p;
}

/** synchronous cached texture (null while the image is still decoding) */
export function texCacheGet(src: string): THREE.Texture | null { return texCache.get(src) ?? null; }

const keysOf = (l: LogoSettings) => JSON.stringify([srcHash(l.src), l.mode, l.threshold, l.detail, l.simplify, l.smooth, l.bgKey]);

export function isLogoReady(l: LogoSettings): boolean {
  if (!l.src) return false;
  if (l.mode === 'flat') return imgCache.has(l.src);
  return shapeCache.has(keysOf(l));
}

export function logoAspect(src: string): number {
  const img = imgCache.get(src);
  if (!img || !img.naturalHeight) return 1;
  return img.naturalWidth / img.naturalHeight;
}

// ---------------------------------------------------------------- tracing
type Pt = [number, number];

function buildMask(img: HTMLImageElement, detail: number, threshold: number, bgKey: LogoSettings['bgKey']) {
  const maxD = Math.max(24, Math.min(420, Math.round(detail)));
  const asp = img.naturalWidth / Math.max(1, img.naturalHeight);
  const w = asp >= 1 ? maxD : Math.max(8, Math.round(maxD * asp));
  const h = asp >= 1 ? Math.max(8, Math.round(maxD / asp)) : maxD;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.clearRect(0, 0, w, h); ctx.drawImage(img, 0, 0, w, h);
  const d = ctx.getImageData(0, 0, w, h).data;

  // is there real transparency?
  let minA = 255, maxA = 0;
  for (let i = 3; i < d.length; i += 4) { if (d[i] < minA) minA = d[i]; if (d[i] > maxA) maxA = d[i]; }
  const hasAlpha = maxA - minA > 12;
  const key = bgKey === 'auto' ? (hasAlpha ? 'alpha' : 'white') : bgKey;

  // bottom-up mask (grid row 0 = bottom of the picture) with y-up math orientation
  const mask = new Uint8Array(w * h);
  for (let gy = 0; gy < h; gy++) {
    const row = h - 1 - gy;
    for (let x = 0; x < w; x++) {
      const o = (row * w + x) * 4;
      const r = d[o], g = d[o + 1], b = d[o + 2], a = d[o + 3];
      let on: boolean;
      if (key === 'alpha') on = a / 255 > threshold;
      else if (key === 'white') on = (1 - Math.min(r, g, b) / 255) > threshold * 0.35;
      else on = Math.max(r, g, b) / 255 > threshold * 0.5;
      mask[gy * w + x] = on ? 1 : 0;
    }
  }
  return { w, h, mask };
}

/** traces the boundary of a binary mask into closed loops (grid coordinates, y up) */
function traceMask(mask: Uint8Array, w: number, h: number): Pt[][] {
  const at = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && mask[y * w + x] === 1;
  const VW = w + 1;
  const key = (x: number, y: number) => y * VW + x;
  const out = new Map<number, number[]>(); // start vertex → list of end vertices
  const add = (ax: number, ay: number, bx: number, by: number) => {
    const k = key(ax, ay); const list = out.get(k); if (list) list.push(key(bx, by)); else out.set(k, [key(bx, by)]);
  };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!at(x, y)) continue;
    if (!at(x, y - 1)) add(x, y, x + 1, y);           // bottom edge → east
    if (!at(x + 1, y)) add(x + 1, y, x + 1, y + 1);   // right edge → north
    if (!at(x, y + 1)) add(x + 1, y + 1, x, y + 1);   // top edge → west
    if (!at(x - 1, y)) add(x, y + 1, x, y);           // left edge → south
  }
  const loops: Pt[][] = [];
  const visited = new Map<number, number>(); // vertex → how many outgoing edges already used
  for (const [start, ends] of out) {
    for (let ei = 0; ei < ends.length; ei++) {
      if ((visited.get(start) ?? 0) > ei) continue;
      const loop: Pt[] = [];
      let cur = start, prevDir: Pt | null = null;
      let guard = 0;
      while (guard++ < 2_000_000) {
        loop.push([cur % VW, Math.floor(cur / VW)]);
        const cands = out.get(cur); if (!cands) break;
        const used = visited.get(cur) ?? 0;
        if (used >= cands.length) break;
        let pick = -1;
        if (cands.length - used === 1 || !prevDir) pick = used;
        else {
          // prefer a right turn (keeps diagonal-touching pixels as separate loops)
          const pref: Pt[] = [[prevDir[1], -prevDir[0]], prevDir, [-prevDir[1], prevDir[0]], [-prevDir[0], -prevDir[1]]];
          for (const pd of pref) {
            for (let k = used; k < cands.length; k++) {
              const t = cands[k]; const tx = (t % VW) - (cur % VW), ty = Math.floor(t / VW) - Math.floor(cur / VW);
              if (Math.sign(tx) === Math.sign(pd[0]) && Math.sign(ty) === Math.sign(pd[1])) { pick = k; break; }
            }
            if (pick >= 0) break;
          }
          if (pick < 0) pick = used;
        }
        const next = cands[pick];
        // move the picked edge to the front of the "unused" range
        [cands[used], cands[pick]] = [cands[pick], cands[used]];
        visited.set(cur, used + 1);
        prevDir = [(next % VW) - (cur % VW), Math.floor(next / VW) - Math.floor(cur / VW)];
        cur = next;
        if (cur === start) break;
      }
      if (loop.length >= 4) loops.push(loop);
    }
  }
  return loops;
}

const area = (p: Pt[]) => { let a = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; a += p[i][0] * q[1] - q[0] * p[i][1]; } return a / 2; };

function rdpOpen(pts: Pt[], eps: number): Pt[] {
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length); keep[0] = 1; keep[pts.length - 1] = 1;
  const stack: [number, number][] = [[0, pts.length - 1]];
  const e2 = eps * eps;
  while (stack.length) {
    const [a, b] = stack.pop()!;
    if (b - a < 2) continue;
    const ax = pts[a][0], ay = pts[a][1], bx = pts[b][0], by = pts[b][1];
    const vx = bx - ax, vy = by - ay; const l2 = vx * vx + vy * vy || 1e-9;
    let md = -1, mi = -1;
    for (let i = a + 1; i < b; i++) {
      let t = ((pts[i][0] - ax) * vx + (pts[i][1] - ay) * vy) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t;
      const dx = pts[i][0] - (ax + vx * t), dy = pts[i][1] - (ay + vy * t);
      const dd = dx * dx + dy * dy;
      if (dd > md) { md = dd; mi = i; }
    }
    if (md > e2 && mi > 0) { keep[mi] = 1; stack.push([a, mi], [mi, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}

function simplifyLoop(loop: Pt[], eps: number): Pt[] {
  if (eps <= 0.01 || loop.length < 8) return loop;
  // split closed loop at the two farthest points
  let far = 0, fd = -1;
  for (let i = 1; i < loop.length; i++) { const d = (loop[i][0] - loop[0][0]) ** 2 + (loop[i][1] - loop[0][1]) ** 2; if (d > fd) { fd = d; far = i; } }
  const a = rdpOpen(loop.slice(0, far + 1), eps);
  const b = rdpOpen([...loop.slice(far), loop[0]], eps);
  return [...a.slice(0, -1), ...b.slice(0, -1)];
}

function chaikin(loop: Pt[], iterations: number): Pt[] {
  let p = loop;
  for (let k = 0; k < iterations; k++) {
    const out: Pt[] = [];
    for (let i = 0; i < p.length; i++) {
      const a = p[i], b = p[(i + 1) % p.length];
      out.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
    }
    p = out;
  }
  return p;
}

function inside(pt: Pt, poly: Pt[]): boolean {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0], yi = poly[i][1], xj = poly[j][0], yj = poly[j][1];
    if ((yi > pt[1]) !== (yj > pt[1]) && pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi || 1e-9) + xi) c = !c;
  }
  return c;
}

/** builds extrudable THREE.Shape[] (with holes) from a logo's silhouette. Returns null while the image loads. */
export function logoShapes(l: LogoSettings, onReady?: () => void): THREE.Shape[] | null {
  if (!l.src || l.mode === 'flat') return null;
  const k = keysOf(l);
  const hit = shapeCache.get(k);
  if (hit) return hit;
  const img = getLogoImage(l.src, onReady);
  if (!img) return null;

  const { w, h, mask } = buildMask(img, l.detail, Math.min(0.98, Math.max(0.02, l.threshold)), l.bgKey ?? 'auto');
  const rawLoops = traceMask(mask, w, h);
  // scale so the longest side becomes 2 world units, centered on the origin
  const s = 2 / Math.max(w, h);
  const eps = 0.35 + l.simplify * 2.6;
  const smoothIters = Math.round(Math.max(0, Math.min(1, l.smooth)) * 3);
  const minArea = Math.max(1.2, (w * h) * 0.00004);

  type Loop = { pts: Pt[]; a: number; bbox: [number, number, number, number] };
  const loops: Loop[] = [];
  for (const raw of rawLoops) {
    if (Math.abs(area(raw)) < minArea) continue;
    let pts = simplifyLoop(raw, eps);
    pts = chaikin(pts, smoothIters);
    // light smoothing pass to remove remaining jaggies (3×3 average, keeps sharp features soft)
    if (smoothIters > 0 && pts.length > 8) {
      pts = pts.map((p, i) => {
        const a = pts[(i - 1 + pts.length) % pts.length], b = pts[(i + 1) % pts.length];
        return [p[0] * 0.5 + (a[0] + b[0]) * 0.25, p[1] * 0.5 + (a[1] + b[1]) * 0.25] as Pt;
      });
    }
    const a = area(pts);
    if (Math.abs(a) < minArea * 0.5) continue;
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const p of pts) { if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1]; }
    loops.push({ pts, a, bbox: [x0, y0, x1, y1] });
  }

  const cx = w / 2, cy = h / 2;
  const toWorld = (pts: Pt[]): Pt[] => pts.map((p) => [(p[0] - cx) * s, (p[1] - cy) * s]);
  const outers = loops.filter((l2) => l2.a > 0).sort((p, q) => q.a - p.a);
  const holes = loops.filter((l2) => l2.a < 0);
  const shapes: THREE.Shape[] = [];
  const outerOf = new Map<Loop, Loop[]>();
  for (const o of outers) outerOf.set(o, []);
  for (const hl of holes) {
    const probe = hl.pts[0];
    let best: Loop | null = null;
    for (const o of outers) {
      if (o.a <= Math.abs(hl.a)) continue;
      const [x0, y0, x1, y1] = o.bbox;
      if (probe[0] < x0 || probe[0] > x1 || probe[1] < y0 || probe[1] > y1) continue;
      if (inside(probe, o.pts) && (!best || o.a < best.a)) best = o;
    }
    if (best) outerOf.get(best)!.push(hl);
  }
  for (const o of outers) {
    const sh = new THREE.Shape(toWorld(o.pts).map(([x, y]) => new THREE.Vector2(x, y)));
    for (const hl of outerOf.get(o) ?? []) sh.holes.push(new THREE.Path(toWorld(hl.pts).map(([x, y]) => new THREE.Vector2(x, y))));
    shapes.push(sh);
  }
  if (shapeCache.size > 24) shapeCache.clear();
  shapeCache.set(k, shapes);
  return shapes;
}

/** cached silhouette statistics for status / UI */
export function logoStats(l: LogoSettings): { parts: number; holes: number } | null {
  const s = l.src && l.mode === '3d' ? shapeCache.get(keysOf(l)) : null;
  if (!s) return null;
  return { parts: s.length, holes: s.reduce((n, sh) => n + sh.holes.length, 0) };
}
