// Export pipeline: PNG (true alpha) / JPG / WebP / SVG / PDF / PSD (layers) / OBJ / turntable sprite sheet
import { writePsd, type Layer as PsdLayer } from 'ag-psd';
import type { Engine } from './engine';
import type { ProjectData } from './types';
import { drawBackground } from './textures';

export type ExportFormat = 'png' | 'jpg' | 'webp' | 'svg' | 'pdf' | 'psd' | 'obj' | 'sprite';
export type SizeId = '1080' | '1920' | '2k' | '4k' | 'custom';
export interface ExportOpts { format: ExportFormat; transparent: boolean; size: SizeId; w: number; h: number; quality: number; frames: number; licensed: boolean;
  onProgress?: (pct: number, label: string) => void; signal?: AbortSignal }
export class ExportCancelled extends Error { constructor() { super('Export cancelled'); this.name = 'ExportCancelled'; } }
export interface ExportResult { blob: Blob; name: string; note?: string }

const LONG: Record<string, number> = { '1080': 1080, '1920': 1920, '2k': 2560, '4k': 3840 };
const toBlob = (c: HTMLCanvasElement, type: string, q = 0.92) => new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('Canvas export failed (size too large?)'))), type, q));
const frame = () => new Promise<void>((r) => requestAnimationFrame(() => setTimeout(r, 20)));
const abortErr = () => new DOMException('Export cancelled', 'AbortError');
const check = (o: ExportOpts) => { if (o.signal?.aborted) throw abortErr(); };
const prog = (o: ExportOpts, pct: number, label: string) => { o.onProgress?.(Math.max(0, Math.min(100, Math.round(pct))), label); };

export function resolveSize(e: Engine, o: ExportOpts): { w: number; h: number; note?: string } {
  const aspect = e.w / e.h; let w: number, h: number;
  if (o.size === 'custom') { w = Math.max(16, Math.round(o.w)); h = Math.max(16, Math.round(o.h)); }
  else { const L = LONG[o.size]; if (aspect >= 1) { w = L; h = Math.round(L / aspect); } else { h = L; w = Math.round(L * aspect); } }
  let note: string | undefined;
  if (!o.licensed && Math.max(w, h) > 1920) { const k = 1920 / Math.max(w, h); w = Math.round(w * k); h = Math.round(h * k); note = 'Unlicensed copy: export limited to 1920px — activate to unlock 2K/4K/custom.'; }
  const budget = 9.5e6; // GPU-safe pixel budget (a little above 4K UHD)
  if (w * h > budget) { const k = Math.sqrt(budget / (w * h)); w = Math.floor(w * k); h = Math.floor(h * k); note = (note ? note + ' ' : '') + 'Reduced to the GPU-safe pixel budget.'; }
  const lim = e.maxSize();
  if (Math.max(w, h) > lim) { const k = lim / Math.max(w, h); w = Math.floor(w * k); h = Math.floor(h * k); note = `Reduced to GPU limit (${lim}px).`; }
  return { w, h, note };
}

function pdfFromJpeg(jpeg: Uint8Array, w: number, h: number): Blob {
  const enc = new TextEncoder(); const parts: Uint8Array[] = []; const offsets: number[] = []; let pos = 0;
  const push = (u: Uint8Array | string) => { const b = typeof u === 'string' ? enc.encode(u) : u; parts.push(b); pos += b.length; };
  const obj = (n: number, body: string | Uint8Array[]) => { offsets[n] = pos; push(`${n} 0 obj\n`); if (typeof body === 'string') push(body); else body.forEach(push); push('\nendobj\n'); };
  const pw = (w * 0.75).toFixed(2), ph = (h * 0.75).toFixed(2);
  push('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  obj(3, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pw} ${ph}] /Contents 4 0 R /Resources << /XObject << /Im0 5 0 R >> >> >>`);
  const content = `q ${pw} 0 0 ${ph} 0 0 cm /Im0 Do Q`;
  obj(4, `<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
  obj(5, [enc.encode(`<< /Type /XObject /Subtype /Image /Width ${w} /Height ${h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`), jpeg, enc.encode('\nendstream')]);
  const xref = pos; push('xref\n0 6\n0000000000 65535 f \n');
  for (let i = 1; i <= 5; i++) push(String(offsets[i]).padStart(10, '0') + ' 00000 n \n');
  push(`trailer\n<< /Size 6 /Root 1 0 R /Info << /Producer (ALGAMMAL 3D DESIGN STUDIO) >> >>\nstartxref\n${xref}\n%%EOF`);
  return new Blob(parts as BlobPart[], { type: 'application/pdf' });
}

export async function runExport(e: Engine, p: ProjectData, o: ExportOpts): Promise<ExportResult> {
  const base = (p.name || 'design').replace(/[^\w\u0600-\u06FF-]+/g, '_');
  const { w, h, note } = resolveSize(e, o);
  await frame(); check(o);
  prog(o, 3, 'Waiting for fonts & textures…');
  try { await e.ensureProjectFonts(p); } catch { /* non-fatal */ }
  check(o);
  // let slow GPU/font queues drain a couple of frames before the first heavy pass
  for (let i = 0; i < 3; i++) { await frame(); check(o); }
  const staged = !!o.onProgress || !!o.signal;
  const stage = async (pct: number, label: string) => { await frame(); check(o); prog(o, pct as number, label); };
  const render = async (transparent: boolean, only?: string, span: [number, number] = [12, 84], tag = '') => {
    if (!staged) return e.renderCanvas(w, h, transparent, only);
    return e.renderCanvasStaged(w, h, transparent, only, async (pct, label) => {
      const mapped = span[0] + (pct / 100) * (span[1] - span[0]);
      await stage(mapped, tag + label);
    });
  };
  switch (o.format) {
    case 'png': { const c = await render(o.transparent); await stage(92, 'Encoding PNG…'); return { blob: await toBlob(c, 'image/png'), name: `${base}_${w}x${h}${o.transparent ? '_transparent' : ''}.png`, note }; }
    case 'jpg': { const c = await render(false); await stage(92, 'Encoding JPG…'); return { blob: await toBlob(c, 'image/jpeg', o.quality), name: `${base}_${w}x${h}.jpg`, note }; }
    case 'webp': { const c = await render(o.transparent); await stage(92, 'Encoding WebP…'); return { blob: await toBlob(c, 'image/webp', o.quality), name: `${base}_${w}x${h}.webp`, note }; }
    case 'pdf': {
      const c = await render(false); await stage(88, 'Encoding JPEG for PDF…'); check(o);
      const jb = await toBlob(c, 'image/jpeg', 0.95);
      return { blob: pdfFromJpeg(new Uint8Array(await jb.arrayBuffer()), c.width, c.height), name: `${base}.pdf`, note: (note ? note + ' ' : '') + 'PDF contains the rendered 3D image (raster).' };
    }
    case 'svg': {
      await stage(20, 'Tracing vector outlines…');
      const paths = e.vectorPaths(w, h);
      await stage(85, 'Writing SVG…');
      const bg = o.transparent || !p.scene.bgVisible || p.scene.bg.type === 'transparent' ? '' : `<rect width="${w}" height="${h}" fill="${p.scene.bg.color}"/>`;
      const body = paths.map((s) => `<path d="${s.d}" fill="${s.fill}" fill-rule="evenodd" fill-opacity="${s.opacity}" stroke="${s.stroke}" stroke-width="${Math.max(0.5, w / 1200)}" stroke-linejoin="round"/>`).join('\n');
      const svg = `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">\n${bg}\n${body}\n</svg>`;
      return { blob: new Blob([svg], { type: 'image/svg+xml' }), name: `${base}.svg`, note: 'SVG contains the flat front-face vector outlines (extrusion/lighting cannot be vectorised).' };
    }
    case 'obj': await stage(40, 'Exporting mesh geometry…'); return { blob: new Blob([e.exportOBJ()], { type: 'text/plain' }), name: `${base}.obj`, note: 'OBJ exports geometry only (no materials).' };
    case 'sprite': {
      const cell = Math.min(512, Math.max(128, Math.round(Math.min(w, h) / 3)));
      await stage(5, `Rendering ${o.frames} turntable frames…`);
      const c = staged ? await e.turntableStaged(o.frames, cell, (pct, label) => stage(5 + (pct / 100) * 85, label)) : e.turntable(o.frames, cell);
      await stage(93, 'Encoding sprite sheet…');
      return { blob: await toBlob(c, 'image/png'), name: `${base}_turntable_${o.frames}f_${cell}px.png`, note: `${o.frames} frames · ${cell}px cells · transparent` };
    }
    case 'psd': {
      const children: PsdLayer[] = [];
      const total = p.layers.filter((l) => l.visible && l.kind !== 'light').length + 1;
      let done = 0;
      if (!o.transparent && p.scene.bgVisible && p.scene.bg.type !== 'transparent') {
        await stage(6, 'Drawing background layer…');
        const bgc = drawBackground(p.scene.bg, w, h, null); children.push({ name: 'Background', canvas: bgc });
        done++;
      }
      for (const l of p.layers) if (l.visible && l.kind !== 'light') {
        const p0 = 6 + (done / total) * 84, p1 = 6 + ((done + 1) / total) * 84;
        if (!staged) { const c = e.renderCanvas(w, h, true, l.id); children.push({ name: l.name, canvas: c, opacity: 1 }); await frame(); done++; continue; }
        const c = await e.renderCanvasStaged(w, h, true, l.id, async (pct, label) => stage(p0 + (pct / 100) * (p1 - p0), `${l.name} — ${label}`));
        children.push({ name: l.name, canvas: c, opacity: 1 });
        done++; check(o);
      }
      await stage(94, 'Building PSD file…');
      const buf = writePsd({ width: w, height: h, children }, { generateThumbnail: true });
      return { blob: new Blob([buf], { type: 'image/vnd.adobe.photoshop' }), name: `${base}.psd`, note: `${children.length} independent layers (pixel layers, lighting baked per layer).` };
    }
  }
}
