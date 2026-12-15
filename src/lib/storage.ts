// Local project storage: IndexedDB (AES-GCM encrypted at rest) + rolling backups + .algproj files (optional password)
import type { ProjectData } from './types';
import { defaultCamera, defaultScene, merge, newLayer } from './types';
import { getDevice } from './license';
import { registerCustomFont } from './fonts';

const b64 = (u: Uint8Array) => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const te = new TextEncoder();

async function deriveKey(secret: string, salt: Uint8Array): Promise<CryptoKey> {
  const km = await crypto.subtle.importKey('raw', te.encode(secret), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: salt as BufferSource, iterations: 120000, hash: 'SHA-256' }, km, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
export interface Sealed { format: 'ALG-ENC-1'; mode: 'device' | 'password'; salt: string; iv: string; ct: string }
export async function seal(data: unknown, password?: string): Promise<Sealed> {
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const secret = password ?? (await getDevice()).id + '|ALG-PROJECTS';
  const key = await deriveKey(secret, salt);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv as BufferSource }, key, te.encode(JSON.stringify(data))));
  return { format: 'ALG-ENC-1', mode: password ? 'password' : 'device', salt: b64(salt), iv: b64(iv), ct: b64(ct) };
}
export async function unseal<T>(s: Sealed, password?: string): Promise<T> {
  const secret = s.mode === 'password' ? password ?? '' : (await getDevice()).id + '|ALG-PROJECTS';
  const key = await deriveKey(secret, unb64(s.salt));
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(s.iv) as BufferSource }, key, unb64(s.ct) as BufferSource);
  return JSON.parse(new TextDecoder().decode(pt)) as T;
}

// ---- IndexedDB ----
const DB = 'alg3d-studio';
function open(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('projects', { keyPath: 'id' }); r.result.createObjectStore('backups', { keyPath: 'id' }); };
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
}
async function tx<T>(store: string, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise((res, rej) => { const r = fn(db.transaction(store, mode).objectStore(store)); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
}
export interface ProjectRecord { id: string; name: string; updated: number; sealed: Sealed; thumb?: string }

export async function saveLocal(p: ProjectData, id: string, thumb?: string): Promise<void> {
  const rec: ProjectRecord = { id, name: p.name, updated: Date.now(), sealed: await seal(p), thumb };
  await tx('projects', 'readwrite', (s) => s.put(rec));
}
export const listLocal = () => tx<ProjectRecord[]>('projects', 'readonly', (s) => s.getAll()).then((l) => l.sort((a, b) => b.updated - a.updated));
export const deleteLocal = (id: string) => tx('projects', 'readwrite', (s) => s.delete(id));
export async function loadLocal(id: string): Promise<ProjectData> {
  const rec = await tx<ProjectRecord>('projects', 'readonly', (s) => s.get(id));
  return normalizeProject(await unseal<ProjectData>(rec.sealed));
}
export async function saveBackup(p: ProjectData): Promise<void> {
  const rec: ProjectRecord = { id: String(Date.now()), name: p.name, updated: Date.now(), sealed: await seal(p) };
  await tx('backups', 'readwrite', (s) => s.put(rec));
  const all = await listBackups();
  for (const old of all.slice(12)) await tx('backups', 'readwrite', (s) => s.delete(old.id));
}
export const listBackups = () => tx<ProjectRecord[]>('backups', 'readonly', (s) => s.getAll()).then((l) => l.sort((a, b) => b.updated - a.updated));
export async function loadBackup(id: string): Promise<ProjectData> {
  const rec = await tx<ProjectRecord>('backups', 'readonly', (s) => s.get(id));
  return normalizeProject(await unseal<ProjectData>(rec.sealed));
}

/** forward-compatible loader: merges saved data over fresh defaults */
export function normalizeProject(raw: ProjectData): ProjectData {
  if (!raw || raw.app !== 'ALGAMMAL-3D-DESIGN-STUDIO') throw new Error('Not an ALGAMMAL project file');
  return {
    ...raw, version: 1,
    layers: raw.layers.map((l) => merge(newLayer(l.kind), l as unknown)),
    scene: merge(defaultScene(), raw.scene as unknown),
    camera: merge(defaultCamera(), raw.camera as unknown),
    customFonts: raw.customFonts ?? [],
  };
}
export async function registerProjectFonts(p: ProjectData) {
  for (const f of p.customFonts) await registerCustomFont(f.id, f.name, unb64(f.data));
}

export async function projectToFile(p: ProjectData, password?: string): Promise<Blob> {
  const json = password ? JSON.stringify(await seal(p, password)) : JSON.stringify(p);
  return new Blob([json], { type: 'application/json' });
}
export async function projectFromText(text: string, password?: string): Promise<{ needsPassword: boolean; project?: ProjectData }> {
  const o = JSON.parse(text);
  if (o.format === 'ALG-ENC-1') {
    if (o.mode === 'password' && !password) return { needsPassword: true };
    return { needsPassword: false, project: normalizeProject(await unseal<ProjectData>(o, password)) };
  }
  return { needsPassword: false, project: normalizeProject(o) };
}
export const bytesToB64 = b64;

export function download(blob: Blob, name: string) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
}
