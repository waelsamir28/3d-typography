// Project-level actions shared by toolbar / modals
import { engine } from './bootstrap';
import { useStore } from './store';
import { makeDefaultProject } from './presets';
import { bytesToB64, download, loadBackup, loadLocal, projectFromText, projectToFile, registerProjectFonts, saveLocal } from './storage';
import { allFonts, registerCustomFont } from './fonts';
import type { ProjectData } from './types';
import { uid } from './types';
import { loadLogoImage, srcHash } from './logo';

let currentId = uid();
export const getCurrentId = () => currentId;

export const withCamera = (p: ProjectData): ProjectData => ({ ...p, camera: engine ? engine.getCamera() : p.camera });

export async function openProjectData(p: ProjectData, id?: string) {
  await registerProjectFonts(p);
  await engine.ensureProjectFonts(p);
  currentId = id ?? uid();
  useStore.getState().setProject(p);
  engine.setProject(p);
  if (p.camera.pos && p.camera.target) engine.setCamera(p.camera); else engine.fit();
}
export async function newProject() { await openProjectData(makeDefaultProject()); useStore.getState().notify('New project created', 'ok'); }

export async function saveToLibrary() {
  const st = useStore.getState(); const p = withCamera(st.project);
  await saveLocal(p, currentId); st.markSaved(); st.notify(`"${p.name}" saved (encrypted, local)`, 'ok');
}
export async function saveToFile(password?: string) {
  const st = useStore.getState(); const p = withCamera(st.project);
  download(await projectToFile(p, password), `${p.name.replace(/[^\w\u0600-\u06FF-]+/g, '_')}.algproj`);
  st.markSaved(); st.notify(password ? 'Project file saved (password-encrypted)' : 'Project file saved', 'ok');
}
export async function openFromText(text: string, password?: string): Promise<'ok' | 'password'> {
  const r = await projectFromText(text, password);
  if (r.needsPassword) return 'password';
  await openProjectData(r.project!); useStore.getState().notify('Project opened', 'ok'); return 'ok';
}
export async function openLocal(id: string) { await openProjectData(await loadLocal(id), id); useStore.getState().notify('Project opened', 'ok'); }
export async function restoreBackup(id: string) { await openProjectData(await loadBackup(id)); useStore.getState().notify('Backup restored', 'ok'); }

export async function importFontFile(file: File) {
  const buf = new Uint8Array(await file.arrayBuffer());
  const id = 'custom-' + uid(); const name = file.name.replace(/\.(ttf|otf|woff)$/i, '');
  await registerCustomFont(id, name, buf);
  useStore.getState().commit((p) => ({ ...p, customFonts: [...p.customFonts, { id, name, data: bytesToB64(buf) }] }));
  const t = useStore.getState().targetLayer();
  if (t?.kind === 'text') useStore.getState().updateLayer(t.id, { text: { fontId: id } });
  useStore.getState().notify(`Font "${name}" imported`, 'ok');
  return allFonts();
}

export function readFileAsDataURL(f: File): Promise<string> {
  return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = () => rej(r.error); r.readAsDataURL(f); });
}

/** Imports any image (transparent PNG/SVG ideal) as a new logo layer: real extruded 3D mesh from its silhouette + artwork on the face */
export async function importLogoFile(file: File) {
  if (!file.type.startsWith('image/')) throw new Error('Please choose an image file (PNG / WebP / SVG).');
  const st = useStore.getState();
  const name = file.name.replace(/\.[^.]+$/, '').slice(0, 40) || 'Logo';
  const key = name + '|' + file.size + '|' + file.lastModified;
  const existing = st.project.layers.find((l) => l.kind === 'logo' && l.logo.name === key);
  const src = await readFileAsDataURL(file);
  await loadLogoImage(src);
  if (existing) {
    st.updateLayer(existing.id, { logo: { src }, visible: true }, 'logo');
    st.select(existing.id);
    st.notify(`Logo "${name}" re-linked`, 'ok');
    return existing.id;
  }
  // inherit the material + extrusion of the selected design so the logo matches the scene immediately
  const base = st.targetLayer();
  const n = st.project.layers.filter((l) => l.kind === 'logo').length + 1;
  const over: Parameters<typeof st.addLayer>[1] = {
    name: `Logo ${n} · ${name}`, pos: [0, base ? base.pos[1] - 1.6 : -1.2, 0.5],
    logo: { src, name: key, mode: '3d' },
    text: { size: 1.1 },
  };
  if (base) { (over as Record<string, unknown>).mat = JSON.parse(JSON.stringify(base.mat)); (over as Record<string, unknown>).geo = JSON.parse(JSON.stringify({ ...base.geo, depth: Math.max(0.35, base.geo.depth * 0.8) })); }
  st.addLayer('logo', over);
  const added = useStore.getState().project.layers.at(-1);
  if (added) useStore.getState().select(added.id);
  st.notify(`Logo "${name}" added as a 3D object — edit it like text`, 'ok');
  return added?.id ?? null;
}

export { srcHash };
