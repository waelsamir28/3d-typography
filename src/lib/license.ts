// Offline licensing: hardware-bound activation codes verified with an embedded ECDSA P-256 PUBLIC key.
// The private signing key lives only in the developer's License Manager (never shipped with the app).
import { PUBLIC_KEY_JWK } from './publicKey';

export const APP_NAME = 'ALGAMMAL 3D DESIGN STUDIO';
export const APP_VERSION = '1.0.0';
export const PRODUCT = 'ALG3D';

export interface LicenseInfo { p: string; h: string; t: string; i: number; e: number; n: string; o?: string }
export interface LicenseStatus { state: 'none' | 'valid' | 'trial' | 'expired' | 'invalid' | 'revoked' | 'wrong-device'; info?: LicenseInfo; message: string; trialDaysLeft?: number }
/** Full feature access: a valid licence OR an active first-run trial. */
export const isFullAccess = (st: LicenseStatus | string) => st === 'valid' || st === 'trial';
export const TRIAL_DAYS = 14;

declare global { interface Window { algammalHost?: { machineId?: string; platform?: string } } }

const enc = new TextEncoder();
const b64uToBytes = (s: string) => { const b = atob(s.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(s.length / 4) * 4, '=')); return Uint8Array.from(b, (c) => c.charCodeAt(0)); };
const hex = (u: ArrayBuffer) => [...new Uint8Array(u)].map((b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();

export interface DeviceInfo { id: string; platform: string; cores: number; memory: string; gpu: string; source: string }
let deviceCache: DeviceInfo | null = null;

function gpuName(): string {
  try {
    const c = document.createElement('canvas'); const gl = (c.getContext('webgl2') || c.getContext('webgl')) as WebGLRenderingContext | null;
    if (!gl) return 'no-webgl';
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    return ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : String(gl.getParameter(gl.RENDERER));
  } catch { return 'unknown'; }
}

export async function getDevice(): Promise<DeviceInfo> {
  if (deviceCache) return deviceCache;
  const host = window.algammalHost?.machineId;
  let seed = localStorage.getItem('alg.seed');
  if (!seed) { seed = hex(crypto.getRandomValues(new Uint8Array(16)).buffer); localStorage.setItem('alg.seed', seed); }
  const nav = navigator as Navigator & { deviceMemory?: number };
  const gpu = gpuName();
  const parts = host ? ['host', host] : ['web', seed, gpu, String(navigator.hardwareConcurrency || 0), navigator.platform || '', String(nav.deviceMemory || 0)];
  const digest = hex(await crypto.subtle.digest('SHA-256', enc.encode(parts.join('|') + '|ALG3D-HWID-V1')));
  const g = digest.slice(0, 16).match(/.{4}/g)!;
  deviceCache = {
    id: `ALG-${g.join('-')}`, platform: window.algammalHost?.platform || navigator.platform || 'unknown', cores: navigator.hardwareConcurrency || 0,
    memory: nav.deviceMemory ? `${nav.deviceMemory} GB+` : 'n/a', gpu, source: host ? 'Windows Machine GUID' : 'Browser device fingerprint',
  };
  return deviceCache;
}

async function pubKey(): Promise<CryptoKey> {
  return crypto.subtle.importKey('jwk', { ...PUBLIC_KEY_JWK }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
}

/** code format: ALG1.<base64url(payload JSON)>.<base64url(64-byte signature)> */
export async function parseSigned<T>(code: string, prefix: string): Promise<{ ok: boolean; data?: T; error?: string }> {
  try {
    const clean = code.replace(/\s+/g, '');
    const [pre, pl, sg] = clean.split('.');
    if (pre !== prefix || !pl || !sg) return { ok: false, error: 'Malformed code' };
    const payload = b64uToBytes(pl), sig = b64uToBytes(sg);
    const ok = await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, await pubKey(), sig as BufferSource, payload as BufferSource);
    if (!ok) return { ok: false, error: 'Invalid signature' };
    return { ok: true, data: JSON.parse(new TextDecoder().decode(payload)) as T };
  } catch (e) { return { ok: false, error: String(e) }; }
}

const revoked = (): string[] => { try { return JSON.parse(localStorage.getItem('alg.revoked') || '[]'); } catch { return []; } };

export async function checkCode(code: string): Promise<LicenseStatus> {
  const r = await parseSigned<LicenseInfo>(code, 'ALG1');
  if (!r.ok || !r.data) return { state: 'invalid', message: 'كود التفعيل غير صالح — Invalid activation code' };
  const info = r.data;
  if (info.p !== PRODUCT) return { state: 'invalid', message: 'This code belongs to another product' };
  const dev = await getDevice();
  if (info.h !== dev.id) return { state: 'wrong-device', info, message: 'هذا الكود مخصص لجهاز آخر — This code is bound to a different device' };
  if (revoked().includes(info.n)) return { state: 'revoked', info, message: 'تم إلغاء هذا الترخيص — License revoked' };
  const now = Math.floor(Date.now() / 1000);
  const last = Number(localStorage.getItem('alg.lastSeen') || 0);
  if (last && now < last - 86400) return { state: 'invalid', info, message: 'System clock rollback detected' };
  localStorage.setItem('alg.lastSeen', String(Math.max(now, last)));
  if (info.e && now > info.e) return { state: 'expired', info, message: 'انتهت صلاحية الترخيص — License expired' };
  return { state: 'valid', info, message: 'الترخيص فعّال — License active' };
}

// First run starts a 14-day fully-featured trial automatically (works offline, stored locally).
export function trialStart(): number {
  let t = Number(localStorage.getItem('alg.trialStart') || 0);
  const last = Number(localStorage.getItem('alg.lastSeen') || 0);
  const now = Math.floor(Date.now() / 1000);
  if (!t || t > now + 86400) { t = now; localStorage.setItem('alg.trialStart', String(t)); }
  localStorage.setItem('alg.lastSeen', String(Math.max(now, last)));
  return t;
}
export function trialInfo(): { left: number; start: number } {
  const start = trialStart();
  const end = start + TRIAL_DAYS * 86400;
  const left = Math.max(0, Math.ceil((end - Date.now() / 1000) / 86400));
  return { left, start };
}
export async function loadStatus(): Promise<LicenseStatus> {
  const code = localStorage.getItem('alg.license');
  if (!code) {
    const { left } = trialInfo();
    if (left > 0) return { state: 'trial', trialDaysLeft: left, message: `نسخة تجريبية — متبقي ${left} يوم · Trial — ${left} day${left > 1 ? 's' : ''} left (all features unlocked)` };
    return { state: 'none', message: 'انتهت الفترة التجريبية — Trial ended. Activate to continue.' };
  }
  const st = await checkCode(code);
  if (st.state === 'invalid' || st.state === 'expired' || st.state === 'revoked' || st.state === 'wrong-device') {
    // keep the trial usable if it is still running
    const { left } = trialInfo();
    if (left > 0 && st.state !== 'revoked') return { state: 'trial', trialDaysLeft: left, info: st.info, message: `نسخة تجريبية — متبقي ${left} يوم · Trial — ${left} day${left > 1 ? 's' : ''} left` };
  }
  return st;
}
export async function resetTrial(): Promise<void> { localStorage.removeItem('alg.trialStart'); }

export async function activate(code: string): Promise<LicenseStatus> {
  const c = code.replace(/\s+/g, '');
  // a signed revocation code can also be pasted here
  if (c.startsWith('ALG1R.')) {
    const r = await parseSigned<{ n: string; p: string }>(c, 'ALG1R');
    if (r.ok && r.data?.p === PRODUCT) {
      localStorage.setItem('alg.revoked', JSON.stringify([...new Set([...revoked(), r.data.n])]));
      return loadStatus();
    }
    return { state: 'invalid', message: 'Invalid revocation code' };
  }
  const st = await checkCode(c);
  if (st.state === 'valid') localStorage.setItem('alg.license', c);
  return st;
}
export function deactivate() { localStorage.removeItem('alg.license'); }
export const SUCCESS_MESSAGE = 'مبروك! تم تفعيل برنامج ALGAMMAL 3D DESIGN STUDIO بنجاح.';
export const DEV_CREDIT = 'تطوير وبرمجة: م / وائل الجمال';
