// Simplified Unicode Bidi Algorithm (UAX #9) — enough for mixed Arabic / Latin / numbers / punctuation
// in a single line: paragraph direction from the first strong character, weak/neutral resolution and
// L2 visual reordering. Concrete output: directional runs in VISUAL order, each with its own direction,
// so the HarfBuzz shaper can shape every run in its natural direction and the layout can place glyphs
// left-to-right (Arabic runs come back from HarfBuzz already in visual order).

export type BiClass = 'L' | 'R' | 'AL' | 'EN' | 'AN' | 'ES' | 'ET' | 'CS' | 'NSM' | 'BN' | 'B' | 'S' | 'WS' | 'ON';
export interface BiRun { text: string; rtl: boolean; level: number; start: number; end: number }

const AR_DIGITS = (c: number) => c >= 0x0660 && c <= 0x0669;
const EXT_AR_DIGITS = (c: number) => c >= 0x06f0 && c <= 0x06f9;
const ARABIC_LETTER = (c: number) =>
  (c >= 0x0620 && c <= 0x064a) || (c >= 0x066e && c <= 0x06d3 && !AR_DIGITS(c) && !EXT_AR_DIGITS(c)) ||
  (c >= 0x06d5 && c <= 0x06dc) || (c >= 0x06de && c <= 0x06e8) || (c >= 0x06ea && c <= 0x06ef) ||
  (c >= 0x06fa && c <= 0x06fc) || c === 0x06ff || (c >= 0x0750 && c <= 0x077f) || (c >= 0x08a0 && c <= 0x08b4) ||
  (c >= 0x08b6 && c <= 0x08bd) || (c >= 0xfb50 && c <= 0xfdfd) || (c >= 0xfe70 && c <= 0xfefc);
const HEBREW = (c: number) => (c >= 0x0590 && c <= 0x05ff) || (c >= 0xfb1d && c <= 0xfdff && !ARABIC_LETTER(c));
const NSM_RANGE = (c: number) => (c >= 0x064b && c <= 0x065f) || c === 0x0670 || (c >= 0x06d6 && c <= 0x06dc) || (c >= 0x06df && c <= 0x06e4) || (c >= 0x06e7 && c <= 0x06e8) || (c >= 0x06ea && c <= 0x06ed) || (c >= 0x0300 && c <= 0x036f) || (c >= 0x08d3 && c <= 0x08ff);

export function bidiClass(cp: number): BiClass {
  if (cp === 0x0a || cp === 0x0d || cp === 0x1c || cp === 0x1d || cp === 0x1e || cp === 0x85 || cp === 0x2029) return 'B';
  if (cp === 0x09 || cp === 0x0b || cp === 0x1f) return 'S';
  if (cp === 0x20 || cp === 0xa0 || cp === 0x2000 || (cp >= 0x2002 && cp <= 0x200a) || cp === 0x202f || cp === 0x205f || cp === 0x3000 || cp === 0x1680) return 'WS';
  if (cp === 0x200b || cp === 0x200c || cp === 0x200d || cp === 0xfeff) return 'BN';
  if (NSM_RANGE(cp) || cp === 0x0610 || (cp >= 0x0611 && cp <= 0x061a)) return 'NSM';
  if (AR_DIGITS(cp) || EXT_AR_DIGITS(cp)) return 'AN';
  if (cp >= 0x30 && cp <= 0x39) return 'EN';
  if (ARABIC_LETTER(cp)) return 'AL';
  if (HEBREW(cp)) return 'R';
  if (cp === 0x002b || cp === 0x002d) return 'ES';
  if (cp === 0x0023 || cp === 0x0024 || cp === 0x0025 || cp === 0x00a2 || cp === 0x00a3 || cp === 0x00a4 || cp === 0x00a5 || cp === 0x066a || cp === 0xfe69) return 'ET';
  if (cp === 0x002c || cp === 0x002e || cp === 0x002f || cp === 0x003a || cp === 0x060c || cp === 0x066b || cp === 0x066c) return 'CS';
  if ((cp >= 0x0041 && cp <= 0x005a) || (cp >= 0x0061 && cp <= 0x007a) || (cp >= 0x00c0 && cp <= 0x02b8) || (cp >= 0x0370 && cp <= 0x058f) || (cp >= 0x1e00 && cp <= 0x1fff) || (cp >= 0x2c60 && cp <= 0x2c7f) || (cp >= 0xa720 && cp <= 0xa7ff)) return 'L';
  return 'ON';
}

/** Splits text into code-point units keeping UTF-16 indices so slices stay valid. */
interface Unit { cp: number; ch: string; i: number; len: number; cls: BiClass }
function units(text: string): Unit[] {
  const out: Unit[] = [];
  for (let i = 0; i < text.length;) {
    const cp = text.codePointAt(i)!;
    const len = cp > 0xffff ? 2 : 1;
    out.push({ cp, ch: text.slice(i, i + len), i, len, cls: bidiClass(cp) });
    i += len;
  }
  return out;
}

export interface BidiResult { base: 'ltr' | 'rtl'; runs: BiRun[]; levels: number[] }

/** Resolves a single paragraph (no newlines) into visual runs. `forceBase` overrides auto-detection. */
export function bidiRuns(text: string, forceBase?: 'ltr' | 'rtl'): BidiResult {
  const u = units(text);
  const n = u.length;
  if (!n) return { base: forceBase ?? 'ltr', runs: [], levels: [] };
  let base: 'ltr' | 'rtl' = forceBase ?? 'ltr';
  if (!forceBase) {
    for (const x of u) { if (x.cls === 'L') { base = 'ltr'; break; } if (x.cls === 'R' || x.cls === 'AL') { base = 'rtl'; break; } }
  }
  const baseLevel = base === 'rtl' ? 1 : 0;
  const types: BiClass[] = u.map((x) => x.cls);

  // W1: NSM takes the type of the previous character
  for (let i = 0; i < n; i++) if (types[i] === 'NSM') types[i] = i ? (types[i - 1] === 'NSM' ? 'ON' : types[i - 1]) : 'ON';
  // W2: EN after AL becomes AN
  let lastStrong: BiClass | null = null;
  for (let i = 0; i < n; i++) {
    if (types[i] === 'L' || types[i] === 'R' || types[i] === 'AL') lastStrong = types[i];
    else if (types[i] === 'EN' && lastStrong === 'AL') types[i] = 'AN';
  }
  // W3: AL → R
  for (let i = 0; i < n; i++) if (types[i] === 'AL') types[i] = 'R';
  // W4: single ES between EN, CS between numbers, ET adjacent to EN
  for (let i = 1; i < n - 1; i++) {
    if (types[i] === 'ES' && types[i - 1] === 'EN' && types[i + 1] === 'EN') types[i] = 'EN';
    if (types[i] === 'CS' && (types[i - 1] === 'EN' || types[i - 1] === 'AN') && types[i - 1] === types[i + 1]) types[i] = types[i - 1];
  }
  // W5: ET adjacent to EN becomes EN
  for (let i = 0; i < n; i++) {
    if (types[i] !== 'ET') continue;
    let j = i; while (j < n && types[j] === 'ET') j++;
    const prevEN = i > 0 && types[i - 1] === 'EN';
    const nextEN = j < n && types[j] === 'EN';
    if (prevEN || nextEN) for (let k = i; k < j; k++) types[k] = 'EN';
    i = j - 1;
  }
  // W6: remaining separators → ON
  for (let i = 0; i < n; i++) if (types[i] === 'ES' || types[i] === 'ET' || types[i] === 'CS') types[i] = 'ON';
  // W7: EN after strong L becomes L
  lastStrong = null;
  for (let i = 0; i < n; i++) {
    if (types[i] === 'L' || types[i] === 'R') lastStrong = types[i];
    else if (types[i] === 'EN' && lastStrong === 'L') types[i] = 'L';
  }
  // N1/N2: neutrals and isolate formatting take the direction of surrounding strong types
  const isNeutral = (t: BiClass) => t === 'B' || t === 'S' || t === 'WS' || t === 'ON';
  const strongDir = (t: BiClass): 'L' | 'R' | null => (t === 'L' ? 'L' : t === 'R' || t === 'EN' || t === 'AN' ? 'R' : null);
  for (let i = 0; i < n; i++) {
    if (!isNeutral(types[i])) continue;
    let j = i; while (j < n && isNeutral(types[j])) j++;
    let prev: 'L' | 'R' | null = null, next: 'L' | 'R' | null = null;
    for (let k = i - 1; k >= 0; k--) { const d = strongDir(types[k]); if (d) { prev = d; break; } }
    for (let k = j; k < n; k++) { const d = strongDir(types[k]); if (d) { next = d; break; } }
    const dir = prev && next ? (prev === next ? prev : (baseLevel === 1 ? 'R' : 'L')) : (prev ?? next ?? (baseLevel === 1 ? 'R' : 'L'));
    const repl: BiClass = dir === 'R' ? 'R' : 'L';
    for (let k = i; k < j; k++) types[k] = repl;
    i = j - 1;
  }
  // I1 / I2: implicit levels
  const levels: number[] = new Array(n);
  for (let i = 0; i < n; i++) {
    const t = types[i];
    if (baseLevel === 0) {
      if (t === 'L') levels[i] = 0;
      else if (t === 'R') levels[i] = 1;
      else levels[i] = 2; // EN / AN
    } else {
      if (t === 'R') levels[i] = 1;
      else levels[i] = 2; // L / EN / AN
    }
  }
  // L1: segment separators and trailing whitespace go back to the paragraph level
  for (let i = 0; i < n; i++) if (u[i].cls === 'B' || u[i].cls === 'S') levels[i] = baseLevel;
  for (let i = n - 1; i >= 0 && (u[i].cls === 'WS' || u[i].cls === 'BN' || u[i].cls === 'B' || u[i].cls === 'S'); i--) levels[i] = baseLevel;
  // L2: reorder — build runs of equal level, then reverse contiguous sequences with level >= l for each odd l
  interface LRun { start: number; len: number; level: number }
  const lruns: LRun[] = [];
  for (let i = 0; i < n;) { let j = i + 1; while (j < n && levels[j] === levels[i]) j++; lruns.push({ start: i, len: j - i, level: levels[i] }); i = j; }
  const maxLevel = Math.max(...levels);
  for (let lvl = maxLevel; lvl >= 1; lvl--) {
    for (let i = 0; i < lruns.length;) {
      if (lruns[i].level < lvl) { i++; continue; }
      let j = i; while (j < lruns.length && lruns[j].level >= lvl) j++;
      const seg = lruns.slice(i, j).reverse();
      lruns.splice(i, j - i, ...seg);
      i = j;
    }
  }
  // merge neighbouring runs of the same parity into visual runs (they flow in one direction)
  const runs: BiRun[] = [];
  for (const r of lruns) {
    const rtl = r.level % 2 === 1;
    const txt = u.slice(r.start, r.start + r.len).map((x) => x.ch).join('');
    if (!txt) continue;
    const last = runs[runs.length - 1];
    if (last && last.rtl === rtl) last.text += txt;
    else runs.push({ text: txt, rtl, level: r.level, start: r.start, end: r.start + r.len });
  }
  return { base, runs, levels };
}

/** Plain visual string (for SVG text, DOM previews, etc.) */
export function visualText(text: string, forceBase?: 'ltr' | 'rtl'): string {
  return bidiRuns(text, forceBase).runs.map((r) => r.text).join('');
}
