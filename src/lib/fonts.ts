// Font system: HarfBuzz (WASM) shaping → real glyph outlines → THREE.Shape (Arabic joining, RTL, diacritics supported)
import * as hb from 'harfbuzzjs';
import * as THREE from 'three';
import type { TextSettings } from './types';

const urls = import.meta.glob('/node_modules/@fontsource/*/files/*-{arabic,latin}-{400,700,900}-normal.woff', {
  query: '?url', import: 'default', eager: true,
}) as Record<string, string>;

export interface FontDef { id: string; name: string; pkg: string; lang: 'ar' | 'en'; weights: number[]; custom?: boolean }

export const FONTS: FontDef[] = [
  { id: 'cairo', name: 'Cairo', pkg: 'cairo', lang: 'ar', weights: [400, 700, 900] },
  { id: 'changa', name: 'Changa', pkg: 'changa', lang: 'ar', weights: [400, 700] },
  { id: 'lalezar', name: 'Lalezar', pkg: 'lalezar', lang: 'ar', weights: [400] },
  { id: 'amiri', name: 'Amiri', pkg: 'amiri', lang: 'ar', weights: [400, 700] },
  { id: 'marhey', name: 'Marhey', pkg: 'marhey', lang: 'ar', weights: [400, 700] },
  { id: 'aref-ruqaa', name: 'Aref Ruqaa', pkg: 'aref-ruqaa', lang: 'ar', weights: [400, 700] },
  { id: 'reem-kufi', name: 'Reem Kufi', pkg: 'reem-kufi', lang: 'ar', weights: [400, 700] },
  { id: 'almarai', name: 'Almarai', pkg: 'almarai', lang: 'ar', weights: [400, 700] },
  { id: 'tajawal', name: 'Tajawal', pkg: 'tajawal', lang: 'ar', weights: [400, 700, 900] },
  { id: 'noto-kufi', name: 'Noto Kufi', pkg: 'noto-kufi-arabic', lang: 'ar', weights: [400, 700, 900] },
  { id: 'anton', name: 'Anton', pkg: 'anton', lang: 'en', weights: [400] },
  { id: 'bebas', name: 'Bebas Neue', pkg: 'bebas-neue', lang: 'en', weights: [400] },
  { id: 'righteous', name: 'Righteous', pkg: 'righteous', lang: 'en', weights: [400] },
  { id: 'cinzel', name: 'Cinzel', pkg: 'cinzel', lang: 'en', weights: [400, 700, 900] },
  { id: 'outfit', name: 'Outfit', pkg: 'outfit', lang: 'en', weights: [400, 700, 900] },
];

const customFonts = new Map<string, FontDef>();
export function allFonts(): FontDef[] { return [...FONTS, ...customFonts.values()]; }
export function findFont(id: string): FontDef { return customFonts.get(id) ?? FONTS.find((f) => f.id === id) ?? FONTS[0]; }
export function nearestWeight(def: FontDef, w: number): number {
  return def.weights.reduce((a, b) => (Math.abs(b - w) < Math.abs(a - w) ? b : a), def.weights[0]);
}

export interface LoadedFont { font: hb.Font; upem: number; key: string }
const ready = new Map<string, LoadedFont>();
const pending = new Map<string, Promise<LoadedFont | null>>();
export let fontsRevision = 0;
export function onFontsRevision(): number { return fontsRevision; }

async function inflate(raw: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([raw as unknown as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/** Converts WOFF 1.0 to a raw sfnt (TTF/OTF) so HarfBuzz can read it. Raw TTF/OTF pass through. */
export async function toSfnt(buf: Uint8Array): Promise<Uint8Array> {
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  if (dv.getUint32(0) !== 0x774f4646) return buf;
  const flavor = dv.getUint32(4), n = dv.getUint16(12);
  const tabs: { tag: number; off: number; cl: number; ol: number; cs: number }[] = [];
  for (let i = 0; i < n; i++) {
    const o = 44 + i * 20;
    tabs.push({ tag: dv.getUint32(o), off: dv.getUint32(o + 4), cl: dv.getUint32(o + 8), ol: dv.getUint32(o + 12), cs: dv.getUint32(o + 16) });
  }
  let size = 12 + 16 * n;
  for (const t of tabs) size += (t.ol + 3) & ~3;
  const out = new Uint8Array(size), od = new DataView(out.buffer);
  od.setUint32(0, flavor); od.setUint16(4, n);
  let sr = 1, es = 0; while (sr * 2 <= n) { sr *= 2; es++; }
  od.setUint16(6, sr * 16); od.setUint16(8, es); od.setUint16(10, n * 16 - sr * 16);
  tabs.sort((a, b) => a.tag - b.tag);
  let pos = 12 + 16 * n;
  for (let i = 0; i < tabs.length; i++) {
    const t = tabs[i];
    const raw = buf.subarray(t.off, t.off + t.cl);
    const data = t.cl < t.ol ? await inflate(raw) : raw;
    const o = 12 + i * 16;
    od.setUint32(o, t.tag); od.setUint32(o + 4, t.cs); od.setUint32(o + 8, pos); od.setUint32(o + 12, t.ol);
    out.set(data, pos); pos += (t.ol + 3) & ~3;
  }
  return out;
}

async function makeFont(buf: Uint8Array, key: string): Promise<LoadedFont> {
  const sfnt = await toSfnt(buf);
  const ab = sfnt.buffer.slice(sfnt.byteOffset, sfnt.byteOffset + sfnt.byteLength) as ArrayBuffer;
  const blob = new hb.Blob(ab);
  const face = new hb.Face(blob);
  const font = new hb.Font(face);
  const upem = (face as unknown as { upem: number }).upem || 1000;
  return { font, upem, key };
}

function loadKey(key: string, url: string | undefined): Promise<LoadedFont | null> {
  if (ready.has(key)) return Promise.resolve(ready.get(key)!);
  if (pending.has(key)) return pending.get(key)!;
  if (!url) return Promise.resolve(null);
  const p = (async () => {
    try {
      const r = await fetch(url);
      const lf = await makeFont(new Uint8Array(await r.arrayBuffer()), key);
      ready.set(key, lf); fontsRevision++;
      return lf;
    } catch (e) { console.warn('font load failed', key, e); return null; }
  })();
  pending.set(key, p);
  return p;
}
const fileUrl = (pkg: string, subset: string, w: number) => urls[`/node_modules/@fontsource/${pkg}/files/${pkg}-${subset}-${w}-normal.woff`];
const fkey = (pkg: string, subset: string, w: number) => `${pkg}|${subset}|${w}`;

/** Loads everything required to lay out text with this font (latin + arabic + arabic fallback). */
export async function ensureFont(fontId: string, weight: number): Promise<void> {
  const def = findFont(fontId);
  if (def.custom) { await pending.get('custom|' + def.id); return; }
  const w = nearestWeight(def, weight);
  const jobs: Promise<unknown>[] = [loadKey(fkey(def.pkg, 'latin', w), fileUrl(def.pkg, 'latin', w))];
  if (def.lang === 'ar') jobs.push(loadKey(fkey(def.pkg, 'arabic', w), fileUrl(def.pkg, 'arabic', w)));
  else jobs.push(loadKey(fkey('cairo', 'arabic', 700), fileUrl('cairo', 'arabic', 700)));
  await Promise.all(jobs);
}

export async function registerCustomFont(id: string, name: string, data: Uint8Array): Promise<FontDef> {
  const p = makeFont(data, 'custom|' + id).then((lf) => { ready.set('custom|' + id, lf); fontsRevision++; return lf; });
  pending.set('custom|' + id, p);
  await p;
  const def: FontDef = { id, name, pkg: id, lang: 'ar', weights: [400], custom: true };
  customFonts.set(id, def);
  return def;
}

function pick(def: FontDef, ar: boolean, weight: number): LoadedFont | undefined {
  if (def.custom) return ready.get('custom|' + def.id);
  const w = nearestWeight(def, weight);
  if (ar) return def.lang === 'ar' ? ready.get(fkey(def.pkg, 'arabic', w)) : ready.get(fkey('cairo', 'arabic', 700));
  return ready.get(fkey(def.pkg, 'latin', w));
}

export function fontsAvailable(fontId: string, weight: number): boolean {
  const def = findFont(fontId);
  return !!pick(def, false, weight) && !!pick(def, true, weight);
}

// ---------- glyph outlines ----------
type Cmd = [string, ...number[]];
const cmdCache = new Map<string, Cmd[]>();
function parsePath(d: string): Cmd[] {
  const out: Cmd[] = [];
  const re = /([MLQCZ])([^MLQCZ]*)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(d))) {
    const nums = m[2].trim().length ? m[2].trim().split(/[\s,]+/).map(Number) : [];
    out.push([m[1], ...nums] as Cmd);
  }
  return out;
}
function glyphCmds(lf: LoadedFont, gid: number): Cmd[] {
  const k = lf.key + ':' + gid;
  let c = cmdCache.get(k);
  if (!c) { c = parsePath(lf.font.glyphToPath(gid)); cmdCache.set(k, c); }
  return c;
}

const AR_RE = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
interface Run { ar: boolean; text: string }
function splitRuns(line: string): Run[] {
  const runs: Run[] = [];
  let prev: boolean | null = null;
  for (const ch of line) {
    const ar: boolean = AR_RE.test(ch) ? true : /\s/.test(ch) ? (prev ?? false) : false;
    if (runs.length && runs[runs.length - 1].ar === ar) runs[runs.length - 1].text += ch;
    else runs.push({ ar, text: ch });
    prev = ar;
  }
  return runs;
}

interface Placed { cmds: Cmd[]; ox: number; oy: number; s: number; rot: number; dy: number; cx: number; cy: number; ar: boolean }
export interface LayoutResult { shapes: THREE.Shape[]; width: number; height: number; missing: boolean }

function polyArea(pts: number[][]): number {
  let a = 0;
  for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; a += p[0] * q[1] - q[0] * p[1]; }
  return a / 2;
}
const hash1 = (i: number) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

export function layoutText(ts: TextSettings): LayoutResult {
  const def = findFont(ts.fontId);
  const src = ts.textCase === 'upper' ? ts.text.toUpperCase() : ts.textCase === 'lower' ? ts.text.toLowerCase() : ts.text;
  const lines = src.split('\n');
  const placed: Placed[] = [];
  const lineW: number[] = [];
  const lineStart: number[] = [];
  let missing = false;

  lines.forEach((line, li) => {
    lineStart.push(placed.length);
    const runs = splitRuns(line);
    const firstStrong = [...line].find((c) => AR_RE.test(c) || /[A-Za-z]/.test(c));
    const rtl = firstStrong ? AR_RE.test(firstStrong) : false;
    const ordered = rtl ? [...runs].reverse() : runs;
    let pen = 0;
    const baseY = -li * ts.size * ts.lineHeight;
    for (const run of ordered) {
      const lf = pick(def, run.ar, ts.weight);
      if (!lf) { missing = true; continue; }
      const s = ts.size / lf.upem;
      const buf = new hb.Buffer();
      buf.addText(run.text);
      buf.guessSegmentProperties();
      hb.shape(lf.font, buf);
      const infos = buf.getGlyphInfos(), pos = buf.getGlyphPositions();
      for (let i = 0; i < infos.length; i++) {
        const gid = infos[i].codepoint;
        const p = pos[i];
        let adv = p.xAdvance;
        if (gid === 0) { adv = adv || lf.upem * 0.25; } else {
          placed.push({ cmds: glyphCmds(lf, gid), ox: (pen + p.xOffset * s) * ts.width, oy: baseY + p.yOffset * s, s, rot: 0, dy: 0, cx: 0, cy: 0, ar: run.ar });
        }
        pen += adv * s;
        if (!run.ar && adv > 0) pen += ts.letterSpacing * ts.size;
        if (ts.wordSpacing && run.text[infos[i].cluster] === ' ') pen += ts.wordSpacing * ts.size;
      }
      (buf as unknown as { destroy?: () => void }).destroy?.();
    }
    lineW.push(pen * ts.width);
  });

  const maxW = Math.max(0, ...lineW);
  lines.forEach((_l, li) => {
    const off = ts.align === 'center' ? (maxW - lineW[li]) / 2 : ts.align === 'right' ? maxW - lineW[li] : 0;
    const end = li + 1 < lines.length ? lineStart[li + 1] : placed.length;
    for (let i = lineStart[li]; i < end; i++) placed[i].ox += off;
  });

  // per-letter jitter (random tilt + baseline shift) — skipped for connected Arabic
  if (ts.jitter) placed.forEach((g, i) => {
    if (!g.cmds.length || g.ar) return;
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const c of g.cmds) for (let k = 1; k < c.length; k += 2) { const x = c[k] as number, y = c[k + 1] as number; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    g.cx = (x0 + x1) / 2; g.cy = (y0 + y1) / 2;
    g.rot = (hash1(i) - 0.5) * ts.jitter * 0.6; g.dy = (hash1(i + 500) - 0.5) * ts.jitter * ts.size * 0.2;
  });
  const pt = (g: Placed, px: number, py: number): [number, number] => {
    let x = px, y = py;
    if (g.rot) { const dx = px - g.cx, dy = py - g.cy, c = Math.cos(g.rot), s = Math.sin(g.rot); x = g.cx + dx * c - dy * s; y = g.cy + dx * s + dy * c; }
    return [g.ox + x * g.s * ts.width, (g.oy + y * g.s + g.dy) * ts.height];
  };

  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const g of placed) for (const c of g.cmds) for (let i = 1; i < c.length; i += 2) {
    const [x, y] = pt(g, c[i] as number, c[i + 1] as number);
    if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y;
  }
  if (!isFinite(minX)) return { shapes: [], width: 0, height: 0, missing };
  const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;

  const shapes: THREE.Shape[] = [];
  for (const g of placed) {
    const sp = new THREE.ShapePath();
    const polys: number[][][] = [];
    let cur: number[][] = [];
    const P = (x: number, y: number): [number, number] => { const [a, b] = pt(g, x, y); return [a - cx, b - cy]; };
    for (const c of g.cmds) {
      const t = c[0];
      if (t === 'M') { sp.moveTo(...P(c[1], c[2])); cur = [[c[1], c[2]]]; polys.push(cur); }
      else if (t === 'L') { sp.lineTo(...P(c[1], c[2])); cur.push([c[1], c[2]]); }
      else if (t === 'Q') { sp.quadraticCurveTo(...P(c[1], c[2]), ...P(c[3], c[4])); cur.push([c[1], c[2]], [c[3], c[4]]); }
      else if (t === 'C') { sp.bezierCurveTo(...P(c[1], c[2]), ...P(c[3], c[4]), ...P(c[5], c[6])); cur.push([c[1], c[2]], [c[3], c[4]], [c[5], c[6]]); }
    }
    if (!sp.subPaths.length) continue;
    let bestA = 0;
    polys.forEach((p) => { const a = polyArea(p); if (Math.abs(a) > Math.abs(bestA)) bestA = a; });
    shapes.push(...sp.toShapes(bestA > 0));
  }
  return { shapes, width: maxX - minX, height: maxY - minY, missing };
}
