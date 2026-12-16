// Font system: HarfBuzz (WASM) shaping → real glyph outlines → THREE.Shape (Arabic joining, RTL, diacritics supported)
import * as hb from 'harfbuzzjs';
import * as THREE from 'three';
import type { TextSettings } from './types';
import { bidiRuns } from './bidi';

const urls = import.meta.glob('/node_modules/@fontsource/*/files/*-{arabic,latin}-{400,700,900}-normal.woff', {
  query: '?url', import: 'default', eager: true,
}) as Record<string, string>;

export interface FontDef { id: string; name: string; nameAr?: string; pkg: string; lang: 'ar' | 'en'; weights: number[]; custom?: boolean; style?: string }

/** 25 Arabic fonts (also carry Latin glyphs) + 25 English display/body fonts = 50 bundled offline fonts */
export const FONTS: FontDef[] = [
  // ---------- Arabic · عربي (25) ----------
  { id: 'cairo', name: 'Cairo', nameAr: 'القاهرة', pkg: 'cairo', lang: 'ar', weights: [400, 700, 900], style: 'Modern sans' },
  { id: 'tajawal', name: 'Tajawal', nameAr: 'تجوال', pkg: 'tajawal', lang: 'ar', weights: [400, 700, 900], style: 'Geometric sans' },
  { id: 'almarai', name: 'Almarai', nameAr: 'المراعي', pkg: 'almarai', lang: 'ar', weights: [400, 700], style: 'Clean sans' },
  { id: 'changa', name: 'Changa', nameAr: 'شنقا', pkg: 'changa', lang: 'ar', weights: [400, 700], style: 'Bold display' },
  { id: 'lalezar', name: 'Lalezar', nameAr: 'لاله زار', pkg: 'lalezar', lang: 'ar', weights: [400], style: 'Heavy display' },
  { id: 'marhey', name: 'Marhey', nameAr: 'مرحى', pkg: 'marhey', lang: 'ar', weights: [400, 700], style: 'Playful' },
  { id: 'aref-ruqaa', name: 'Aref Ruqaa', nameAr: 'عارف رقعة', pkg: 'aref-ruqaa', lang: 'ar', weights: [400, 700], style: 'Ruqaa calligraphy' },
  { id: 'reem-kufi', name: 'Reem Kufi', nameAr: 'ريم كوفي', pkg: 'reem-kufi', lang: 'ar', weights: [400, 700], style: 'Kufi geometric' },
  { id: 'noto-kufi', name: 'Noto Kufi', nameAr: 'نوتو كوفي', pkg: 'noto-kufi-arabic', lang: 'ar', weights: [400, 700, 900], style: 'Kufi modern' },
  { id: 'amiri', name: 'Amiri', nameAr: 'أميري', pkg: 'amiri', lang: 'ar', weights: [400, 700], style: 'Naskh classical' },
  { id: 'noto-naskh', name: 'Noto Naskh', nameAr: 'نوتو نسخ', pkg: 'noto-naskh-arabic', lang: 'ar', weights: [400, 700], style: 'Naskh readable' },
  { id: 'noto-sans-arabic', name: 'Noto Sans Arabic', nameAr: 'نوتو سانس', pkg: 'noto-sans-arabic', lang: 'ar', weights: [400, 700, 900], style: 'Neutral sans' },
  { id: 'alexandria', name: 'Alexandria', nameAr: 'الإسكندرية', pkg: 'alexandria', lang: 'ar', weights: [400, 700, 900], style: 'Geometric' },
  { id: 'el-messiri', name: 'El Messiri', nameAr: 'المسيري', pkg: 'el-messiri', lang: 'ar', weights: [400, 700], style: 'Elegant display' },
  { id: 'lemonada', name: 'Lemonada', nameAr: 'ليمونادة', pkg: 'lemonada', lang: 'ar', weights: [400, 700], style: 'Rounded' },
  { id: 'kufam', name: 'Kufam', nameAr: 'كوفام', pkg: 'kufam', lang: 'ar', weights: [400, 700, 900], style: 'Sturdy Kufi' },
  { id: 'mada', name: 'Mada', nameAr: 'مدى', pkg: 'mada', lang: 'ar', weights: [400, 700, 900], style: 'Minimal sans' },
  { id: 'readex-pro', name: 'Readex Pro', nameAr: 'ريدكس', pkg: 'readex-pro', lang: 'ar', weights: [400, 700], style: 'UI sans' },
  { id: 'baloo-arabic', name: 'Baloo Bhaijaan', nameAr: 'بالو', pkg: 'baloo-bhaijaan-2', lang: 'ar', weights: [400, 700], style: 'Thick friendly' },
  { id: 'mirza', name: 'Mirza', nameAr: 'ميرزا', pkg: 'mirza', lang: 'ar', weights: [400, 700], style: 'Nastaliq-flavoured' },
  { id: 'lateef', name: 'Lateef', nameAr: 'لطيف', pkg: 'lateef', lang: 'ar', weights: [400, 700], style: 'Traditional' },
  { id: 'scheherazade', name: 'Scheherazade', nameAr: 'شهرزاد', pkg: 'scheherazade-new', lang: 'ar', weights: [400, 700], style: 'Traditional Naskh' },
  { id: 'jomhuria', name: 'Jomhuria', nameAr: 'جمهورية', pkg: 'jomhuria', lang: 'ar', weights: [400], style: 'Tall poster' },
  { id: 'katibeh', name: 'Katibeh', nameAr: 'كاتبة', pkg: 'katibeh', lang: 'ar', weights: [400], style: 'Calligraphic' },
  { id: 'rakkas', name: 'Rakkas', nameAr: 'رقاص', pkg: 'rakkas', lang: 'ar', weights: [400], style: 'Heavy Kufi display' },
  // ---------- English (25) ----------
  { id: 'anton', name: 'Anton', pkg: 'anton', lang: 'en', weights: [400], style: 'Poster impact' },
  { id: 'bebas', name: 'Bebas Neue', pkg: 'bebas-neue', lang: 'en', weights: [400], style: 'Tall caps' },
  { id: 'righteous', name: 'Righteous', pkg: 'righteous', lang: 'en', weights: [400], style: 'Retro rounded' },
  { id: 'cinzel', name: 'Cinzel', pkg: 'cinzel', lang: 'en', weights: [400, 700, 900], style: 'Engraved serif' },
  { id: 'outfit', name: 'Outfit', pkg: 'outfit', lang: 'en', weights: [400, 700, 900], style: 'Modern sans' },
  { id: 'oswald', name: 'Oswald', pkg: 'oswald', lang: 'en', weights: [400, 700], style: 'Condensed' },
  { id: 'playfair', name: 'Playfair Display', pkg: 'playfair-display', lang: 'en', weights: [400, 700, 900], style: 'Editorial serif' },
  { id: 'poppins', name: 'Poppins', pkg: 'poppins', lang: 'en', weights: [400, 700, 900], style: 'Geometric sans' },
  { id: 'montserrat', name: 'Montserrat', pkg: 'montserrat', lang: 'en', weights: [400, 700, 900], style: 'City sans' },
  { id: 'raleway', name: 'Raleway', pkg: 'raleway', lang: 'en', weights: [400, 700, 900], style: 'Elegant sans' },
  { id: 'roboto', name: 'Roboto', pkg: 'roboto', lang: 'en', weights: [400, 700, 900], style: 'Neutral sans' },
  { id: 'pacifico', name: 'Pacifico', pkg: 'pacifico', lang: 'en', weights: [400], style: 'Brush script' },
  { id: 'lobster', name: 'Lobster', pkg: 'lobster', lang: 'en', weights: [400], style: 'Bold script' },
  { id: 'bungee', name: 'Bungee', pkg: 'bungee', lang: 'en', weights: [400], style: 'Block display' },
  { id: 'orbitron', name: 'Orbitron', pkg: 'orbitron', lang: 'en', weights: [400, 700, 900], style: 'Sci-fi' },
  { id: 'press-start', name: 'Press Start 2P', pkg: 'press-start-2p', lang: 'en', weights: [400], style: 'Pixel game' },
  { id: 'russo-one', name: 'Russo One', pkg: 'russo-one', lang: 'en', weights: [400], style: 'Tech display' },
  { id: 'black-ops', name: 'Black Ops One', pkg: 'black-ops-one', lang: 'en', weights: [400], style: 'Stencil military' },
  { id: 'aclonica', name: 'Aclonica', pkg: 'aclonica', lang: 'en', weights: [400], style: 'Sports round' },
  { id: 'luckiest-guy', name: 'Luckiest Guy', pkg: 'luckiest-guy', lang: 'en', weights: [400], style: 'Cartoon' },
  { id: 'fredoka', name: 'Fredoka', pkg: 'fredoka', lang: 'en', weights: [400, 700], style: 'Soft rounded' },
  { id: 'titan-one', name: 'Titan One', pkg: 'titan-one', lang: 'en', weights: [400], style: 'Comic heavy' },
  { id: 'bowlby-one', name: 'Bowlby One', pkg: 'bowlby-one', lang: 'en', weights: [400], style: 'Chunky' },
  { id: 'bangers', name: 'Bangers', pkg: 'bangers', lang: 'en', weights: [400], style: 'Comic book' },
  { id: 'alfa-slab', name: 'Alfa Slab One', pkg: 'alfa-slab-one', lang: 'en', weights: [400], style: 'Heavy slab' },
];

export const FONT_COUNT_AR = FONTS.filter((f) => f.lang === 'ar').length;
export const FONT_COUNT_EN = FONTS.filter((f) => f.lang === 'en').length;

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

// HarfBuzz's wasm module cannot be entered from two async tasks at once — font creation is serialised through a queue
let fontQueue: Promise<unknown> = Promise.resolve();
function loadKey(key: string, url: string | undefined): Promise<LoadedFont | null> {
  if (ready.has(key)) return Promise.resolve(ready.get(key)!);
  if (pending.has(key)) return pending.get(key)!;
  if (!url) return Promise.resolve(null);
  const p = fontQueue.then(async () => {
    if (ready.has(key)) return ready.get(key)!;
    try {
      const r = await fetch(url);
      const lf = await makeFont(new Uint8Array(await r.arrayBuffer()), key);
      ready.set(key, lf); fontsRevision++;
      return lf;
    } catch (e) { console.warn('font load failed', key, e); pending.delete(key); return null; }
  });
  fontQueue = p.catch(() => null);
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
  else jobs.push(loadKey(fkey('cairo-arabic', 'arabic', 700), fileUrl('cairo', 'arabic', 700)));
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
  if (ar) return def.lang === 'ar' ? ready.get(fkey(def.pkg, 'arabic', w)) : ready.get(fkey('cairo-arabic', 'arabic', 700));
  const lat = ready.get(fkey(def.pkg, 'latin', w));
  // many display fonts exist only in a single subset — fall back to the Arabic face so Latin text still renders
  if (lat) return lat;
  return def.lang === 'ar' ? ready.get(fkey(def.pkg, 'arabic', w)) : ready.get(fkey('cairo-arabic', 'arabic', 700));
}

// Arabic fonts ship an arabic subset; the latin subset is optional (the Arabic face already covers Latin glyphs)
export function fontsAvailable(fontId: string, weight: number): boolean {
  const def = findFont(fontId);
  if (def.custom) return !!ready.get('custom|' + def.id);
  if (def.lang === 'ar') return !!pick(def, true, weight);
  return !!pick(def, false, weight);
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

interface Run { ar: boolean; text: string }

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
    // Full Unicode bidi (UAX #9 subset): every line becomes VISUAL runs — Arabic runs keep their
    // natural RTL shaping order, Latin / digits in the middle of Arabic stay LTR, punctuation follows
    // the direction of its neighbours. Glyphs are then laid out left → right in visual order.
    const runs: Run[] = bidiRuns(line).runs.map((r) => ({ ar: r.rtl, text: r.text }));
    let pen = 0;
    const baseY = -li * ts.size * ts.lineHeight;
    for (const run of runs) {
      // fallback chain so a slow / unavailable subset never blanks the layer
      const lf = pick(def, run.ar, ts.weight) ?? ready.get(fkey('cairo-arabic', 'arabic', 700)) ?? ready.get(fkey(def.lang === 'ar' ? def.pkg : 'cairo', def.lang === 'ar' ? 'arabic' : 'latin', nearestWeight(def, ts.weight)));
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
