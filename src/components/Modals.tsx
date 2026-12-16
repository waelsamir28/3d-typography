import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Copy, Download, FolderOpen, KeyRound, Loader2, PackageOpen, Puzzle, Save, ScrollText, ShieldCheck, Trash2, Upload, History, FileLock2 } from 'lucide-react';
import { useStore } from '@/lib/store';
import { engine } from '@/lib/bootstrap';
import { APP_NAME, APP_VERSION, DEV_CREDIT, SUCCESS_MESSAGE, TRIAL_DAYS, activate, deactivate, getDevice, isFullAccess, loadStatus, type DeviceInfo } from '@/lib/license';
import { runExport, resolveSize, type ExportFormat, type ExportOpts, type SizeId } from '@/lib/exporters';
import { download, deleteLocal, listBackups, listLocal, type ProjectRecord } from '@/lib/storage';
import { openFromText, openLocal, restoreBackup, saveToFile, saveToLibrary } from '@/lib/actions';
import { Btn, Credits, Modal, Select, Slider, Toggle, Segmented } from './ui';
import { cn } from '@/utils/cn';
import { bootPlugins, listPlugins, parsePlugin, pluginJSON, samplePlugin, type InstalledPlugin } from '@/lib/plugins';

export function Modals() {
  const m = useStore((s) => s.modal); const close = () => useStore.getState().setModal('none');
  if (m === 'activate') return <ActivateModal onClose={close} />;
  if (m === 'export') return <ExportModal onClose={close} />;
  if (m === 'projects') return <ProjectsModal onClose={close} />;
  if (m === 'plugins') return <PluginsModal onClose={close} />;
  return null;
}

function ActivateModal({ onClose }: { onClose: () => void }) {
  const s = useStore(); const [dev, setDev] = useState<DeviceInfo | null>(null);
  const [code, setCode] = useState(''); const [busy, setBusy] = useState(false); const [done, setDone] = useState(false); const [err, setErr] = useState(''); const [copied, setCopied] = useState(false);
  useEffect(() => { getDevice().then(setDev); }, []);
  const lic = s.license;
  const run = async () => {
    setBusy(true); setErr('');
    const st = await activate(code); s.setLicense(await loadStatus());
    setBusy(false);
    if (st.state === 'valid') { setDone(true); setCode(''); } else if (st.state === 'none') setErr('تم تطبيق كود إلغاء الترخيص — Revocation applied'); else setErr(st.message);
  };
  const copy = async () => { if (!dev) return; try { await navigator.clipboard.writeText(dev.id); } catch { const t = document.createElement('textarea'); t.value = dev.id; document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove(); } setCopied(true); setTimeout(() => setCopied(false), 1500); };
  const badge = lic.state === 'valid' ? 'bg-emerald-500/15 text-emerald-300 border-emerald-600/50' : lic.state === 'trial' ? 'bg-sky-500/10 text-sky-300 border-sky-700/50' : lic.state === 'none' ? 'bg-amber-500/10 text-amber-300 border-amber-600/50' : 'bg-red-500/10 text-red-300 border-red-700/50';
  return (
    <Modal title={<span className="flex items-center gap-2"><KeyRound size={15} />تفعيل البرنامج – Activate</span>} onClose={onClose} width={540} footer={<Credits />}>
      {done ? (
        <div className="text-center py-4 fade-up">
          <CheckCircle2 size={54} className="mx-auto text-emerald-400 mb-3" />
          <div dir="rtl" className="text-[16px] font-bold text-emerald-300 leading-relaxed">{SUCCESS_MESSAGE}</div>
          <div dir="rtl" className="text-[13px] text-dim mt-2">{DEV_CREDIT}</div>
          <Btn variant="solid" className="mt-5" onClick={onClose}>ابدأ التصميم — Start designing</Btn>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2 text-[11px] mb-3">
            <Info k="Software" v={APP_NAME} /><Info k="Version" v={APP_VERSION} />
            <Info k="Platform" v={dev?.platform ?? '…'} /><Info k="ID source" v={dev?.source ?? '…'} />
          </div>
          <div className="text-[10.5px] uppercase tracking-wide text-dim mb-1">Hardware ID · كود الجهاز</div>
          <div className="flex gap-2 mb-3">
            <div className="flex-1 bg-panel2 border border-line rounded-md px-3 py-2 font-mono text-[14px] tracking-wider text-accent select-all">{dev?.id ?? '…'}</div>
            <Btn variant="outline" onClick={copy}><Copy size={13} />{copied ? 'Copied ✓' : 'Copy'}</Btn>
          </div>
          <div className={cn('rounded-md border px-3 py-2 text-[12px] mb-3 flex items-center gap-2', badge)}>
            {lic.state === 'valid' ? <ShieldCheck size={15} /> : <KeyRound size={15} />}
            <span dir="auto" className="flex-1">{lic.message}</span>
            {lic.info && <span className="text-[10.5px] opacity-80">{lic.info.t} · {lic.info.e ? 'until ' + new Date(lic.info.e * 1000).toLocaleDateString() : 'lifetime'} · #{lic.info.n}</span>}
          </div>
          <div className="text-[10.5px] uppercase tracking-wide text-dim mb-1">Activation code · كود التفعيل</div>
          <textarea value={code} onChange={(e) => setCode(e.target.value)} rows={4} spellCheck={false} placeholder="ALG1.xxxxxxxx.xxxxxxxx" className="w-full bg-panel2 border border-line rounded-md px-3 py-2 font-mono text-[11px] outline-none focus:border-accent resize-none break-all" />
          {err && <div dir="auto" className="mt-2 text-[11.5px] text-red-300 bg-red-950/40 border border-red-900/70 rounded px-2.5 py-1.5">{err}</div>}
          <div className="flex gap-2 mt-3">
            <Btn variant="solid" className="flex-1" onClick={run} disabled={busy || code.trim().length < 20}>{busy ? <Loader2 size={14} className="animate-spin" /> : <ShieldCheck size={14} />}تفعيل · Activate</Btn>
            {lic.state === 'valid' && <Btn variant="outline" onClick={async () => { deactivate(); s.setLicense(await loadStatus()); }}>Remove license</Btn>}
          </div>
          {lic.state === 'trial' && <div dir="auto" className="mt-2 text-[11px] text-sky-300/90 leading-relaxed">نسخة تجريبية كاملة المزايا — متبقي {lic.trialDaysLeft} يوم من {TRIAL_DAYS}. بعد انتهائها تُقفل مزايا التصدير الكبير حتى التفعيل. / Full-feature trial — {lic.trialDaysLeft} of {TRIAL_DAYS} days left.</div>}
          <ol dir="auto" className="mt-4 text-[10.5px] text-dim space-y-0.5 list-decimal pl-4 leading-relaxed">
            <li>انسخ كود الجهاز (Hardware ID) وأرسله إلى الدعم الفني. / Copy your Hardware ID and send it to support.</li>
            <li>سيرسل لك المطور كود التفعيل الموقّع رقمياً. / You will receive a digitally-signed code.</li>
            <li>الصق الكود هنا واضغط تفعيل — يعمل دون إنترنت. / Paste it and press Activate — works fully offline.</li>
          </ol>
        </>
      )}
    </Modal>
  );
}
const Info = ({ k, v }: { k: string; v: string }) => <div className="bg-panel2/70 border border-line rounded px-2.5 py-1.5"><div className="text-[9.5px] text-dim uppercase tracking-wide">{k}</div><div className="text-fg truncate">{v}</div></div>;

function ExportModal({ onClose }: { onClose: () => void }) {
  const s = useStore();
  const [o, setO] = useState<ExportOpts>({ format: 'png', transparent: true, size: '1920', w: 2000, h: 1200, quality: 0.92, frames: 24, licensed: isFullAccess(s.license) });
  const [busy, setBusy] = useState(false); const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [pr, setPr] = useState<{ pct: number; label: string }>({ pct: 0, label: '' });
  const abort = useRef<AbortController | null>(null);
  const up = (p: Partial<ExportOpts>) => setO((x) => ({ ...x, ...p }));
  const fmts: { value: ExportFormat; label: string }[] = [
    { value: 'png', label: 'PNG' }, { value: 'jpg', label: 'JPG' }, { value: 'webp', label: 'WebP' }, { value: 'svg', label: 'SVG (vector outline)' }, { value: 'pdf', label: 'PDF' },
    { value: 'psd', label: 'PSD (separate layers)' }, { value: 'obj', label: 'OBJ (3D model)' }, { value: 'sprite', label: 'Turntable sprite sheet' },
  ];
  const sz = resolveSize(engine, { ...o, licensed: isFullAccess(s.license) });
  const alpha = ['png', 'webp', 'svg', 'psd', 'sprite'].includes(o.format);
  const raster = ['png', 'jpg', 'webp', 'pdf', 'psd', 'svg'].includes(o.format);
  const go = async () => {
    setBusy(true); setMsg(null); setPr({ pct: 0, label: 'Starting…' });
    const ctl = new AbortController(); abort.current = ctl;
    try {
      const r = await runExport(engine, s.project, { ...o, licensed: isFullAccess(s.license), signal: ctl.signal, onProgress: (pct, label) => setPr({ pct, label }) });
      setPr({ pct: 100, label: 'Done' });
      download(r.blob, r.name); setMsg({ ok: true, t: `${r.name} — ${(r.blob.size / 1024).toFixed(0)} KB${r.note ? ' · ' + r.note : ''}` });
    } catch (e) {
      const ab = (e as { name?: string }).name === 'AbortError';
      setMsg(ab ? { ok: false, t: 'تم إلغاء التصدير — Export cancelled.' } : { ok: false, t: String((e as Error).message ?? e) });
      if (ab) setPr({ pct: 0, label: 'Cancelled' });
    } finally { setBusy(false); abort.current = null; }
  };
  const cancel = () => abort.current?.abort();
  return (
    <Modal title={<span className="flex items-center gap-2"><Download size={15} />Export</span>} onClose={onClose} width={480} footer={<Credits />}>
      <Select label="Format" value={o.format} options={fmts} onChange={(v) => up({ format: v, transparent: ['png', 'webp', 'svg', 'psd', 'sprite'].includes(v) ? o.transparent : false })} />
      {alpha && o.format !== 'sprite' && <Toggle label="Transparent background (true alpha, no white fringes)" value={o.transparent} onChange={(v) => up({ transparent: v })} />}
      {raster && (
        <>
          <Segmented<SizeId> value={o.size} onChange={(v) => up({ size: v })} options={[{ value: '1080', label: '1080' }, { value: '1920', label: '1920' }, { value: '2k', label: '2K' }, { value: '4k', label: '4K' }, { value: 'custom', label: 'Custom' }]} />
          {o.size === 'custom' && <div className="grid grid-cols-2 gap-2 mb-2">
            <label className="text-[11px] text-dim">Width<input type="number" value={o.w} min={16} max={8192} onChange={(e) => up({ w: +e.target.value })} className="w-full bg-panel2 border border-line rounded px-2 py-1 text-fg mt-0.5" /></label>
            <label className="text-[11px] text-dim">Height<input type="number" value={o.h} min={16} max={8192} onChange={(e) => up({ h: +e.target.value })} className="w-full bg-panel2 border border-line rounded px-2 py-1 text-fg mt-0.5" /></label>
          </div>}
          <div className="text-[11px] text-dim mb-2">Output: <b className="text-fg">{sz.w} × {sz.h}px</b>{sz.note && <span className="text-amber-400"> · {sz.note}</span>}</div>
        </>
      )}
      {(o.format === 'jpg' || o.format === 'webp') && <Slider label="Quality" value={o.quality} min={0.4} max={1} step={0.01} onChange={(v) => up({ quality: v })} />}
      {o.format === 'sprite' && <Select label="Frames" value={String(o.frames) as '24'} options={['12', '24', '36', '48'] as never} onChange={(v) => up({ frames: +v })} />}
      <div className="text-[10.5px] text-dim mb-3 leading-relaxed">
        {o.format === 'svg' && 'SVG exports the flat front-face outlines (3D shading cannot be vectorised).'}
        {o.format === 'pdf' && 'PDF embeds the rendered 3D image.'}
        {o.format === 'psd' && 'PSD: every visible layer is rendered separately with transparency and written as an independent layer.'}
        {o.format === 'obj' && 'OBJ: geometry of all visible layers (no materials).'}
        {o.format === 'sprite' && 'Transparent turntable: frames rotate the design 360° around Y.'}
        {(o.format === 'png' || o.format === 'webp') && 'Glow & reflections are preserved over transparency (no clipped highlights).'}
      </div>
      {busy && (
        <div className="mb-2.5">
          <div className="flex items-center justify-between text-[10.5px] text-dim mb-1">
            <span className="truncate">{pr.label || 'Rendering…'}</span><span className="tabular-nums text-fg">{pr.pct}%</span>
          </div>
          <div className="h-1.5 rounded-full bg-panel2 border border-line overflow-hidden">
            <div className="h-full bg-accent transition-[width] duration-150 ease-out" style={{ width: `${pr.pct}%` }} />
          </div>
        </div>
      )}
      <div className="flex gap-2">
        <Btn variant="solid" className="flex-1 py-2" onClick={go} disabled={busy}>{busy ? <><Loader2 size={14} className="animate-spin" />Rendering… {pr.pct}%</> : <><Download size={14} />Export now</>}</Btn>
        {busy && <Btn variant="outline" className="py-2" onClick={cancel} title="Stop the export"><Trash2 size={14} />Cancel</Btn>}
      </div>
      {msg && <div className={cn('mt-3 text-[11.5px] rounded px-2.5 py-2 border', msg.ok ? 'text-emerald-300 bg-emerald-950/30 border-emerald-800/60' : 'text-red-300 bg-red-950/40 border-red-900/70')}>{msg.t}</div>}
    </Modal>
  );
}

function ProjectsModal({ onClose }: { onClose: () => void }) {
  const s = useStore(); const file = useRef<HTMLInputElement>(null);
  const [list, setList] = useState<ProjectRecord[]>([]); const [back, setBack] = useState<ProjectRecord[]>([]);
  const [pw, setPw] = useState(''); const [pending, setPending] = useState<string | null>(null); const [err, setErr] = useState('');
  const refresh = () => { listLocal().then(setList).catch(() => setList([])); listBackups().then(setBack).catch(() => setBack([])); };
  useEffect(refresh, []);
  const tryOpen = async (text: string, password?: string) => {
    try { const r = await openFromText(text, password); if (r === 'password') { setPending(text); setErr(''); } else onClose(); }
    catch (e) { setErr(password ? 'Wrong password or corrupted file' : String((e as Error).message ?? e)); }
  };
  const guard = (fn: () => Promise<void>) => fn().then(refresh).catch((e) => s.notify(String(e), 'err'));
  return (
    <Modal title={<span className="flex items-center gap-2"><FolderOpen size={15} />Projects</span>} onClose={onClose} width={560} footer={<Credits />}>
      <div className="grid grid-cols-2 gap-2 mb-3">
        <Btn variant="solid" onClick={() => guard(saveToLibrary)}><Save size={13} />Save to library (encrypted)</Btn>
        <Btn variant="outline" onClick={() => file.current?.click()}><Upload size={13} />Open .algproj file</Btn>
      </div>
      <input ref={file} type="file" accept=".algproj,application/json" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (f) await tryOpen(await f.text()); e.target.value = ''; }} />
      <div className="p-2.5 rounded-lg border border-line bg-panel2/60 mb-4">
        <div className="text-[10.5px] uppercase tracking-wide text-dim mb-1.5 flex items-center gap-1"><FileLock2 size={11} />Save as file</div>
        <div className="flex gap-2">
          <input type="password" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="Optional password (AES-256-GCM)" className="flex-1 bg-panel border border-line rounded px-2 py-1 text-[11.5px] outline-none focus:border-accent" />
          <Btn variant="outline" onClick={() => guard(() => saveToFile(pw || undefined))}><Download size={13} />Save file</Btn>
        </div>
        <div className="text-[10px] text-dim mt-1.5">Library & automatic backups are always encrypted at rest with a key bound to this device. Files are plain editable JSON unless you set a password.</div>
      </div>
      {pending && (
        <div className="p-2.5 rounded-lg border border-accent/50 bg-panel2 mb-4">
          <div className="text-[11.5px] mb-1.5">This project file is password protected:</div>
          <div className="flex gap-2"><input type="password" autoFocus value={pw} onChange={(e) => setPw(e.target.value)} className="flex-1 bg-panel border border-line rounded px-2 py-1 text-[12px] outline-none focus:border-accent" /><Btn variant="solid" onClick={() => tryOpen(pending, pw)}>Unlock</Btn></div>
        </div>
      )}
      {err && <div className="mb-3 text-[11.5px] text-red-300 bg-red-950/40 border border-red-900/70 rounded px-2.5 py-1.5">{err}</div>}
      <div className="text-[10.5px] uppercase tracking-wide text-dim mb-1.5">Local library</div>
      <div className="space-y-1 mb-4 max-h-40 overflow-auto">
        {list.map((r) => (
          <div key={r.id} className="flex items-center gap-2 px-2.5 py-1.5 rounded-md border border-line bg-panel2/60">
            <button className="flex-1 text-left truncate hover:text-accent" onClick={() => guard(async () => { await openLocal(r.id); onClose(); })}>{r.name}</button>
            <span className="text-[10px] text-dim">{new Date(r.updated).toLocaleString()}</span>
            <button className="text-dim hover:text-red-400" onClick={() => guard(() => deleteLocal(r.id) as Promise<void>)}><Trash2 size={12} /></button>
          </div>
        ))}
        {!list.length && <div className="text-dim text-[11.5px]">No saved projects yet.</div>}
      </div>
      <div className="text-[10.5px] uppercase tracking-wide text-dim mb-1.5 flex items-center gap-1"><History size={11} />Automatic backups (last 12)</div>
      <div className="space-y-1 max-h-32 overflow-auto">
        {back.map((r) => (
          <button key={r.id} className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-md border border-line bg-panel2/60 hover:border-accent text-left" onClick={() => guard(async () => { await restoreBackup(r.id); onClose(); })}>
            <span className="truncate">{r.name}</span><span className="text-[10px] text-dim">{new Date(r.updated).toLocaleString()}</span>
          </button>
        ))}
        {!back.length && <div className="text-dim text-[11.5px]">Backups appear here automatically while you work.</div>}
      </div>
    </Modal>
  );
}

function PluginsModal({ onClose }: { onClose: () => void }) {
  const s = useStore(); const file = useRef<HTMLInputElement>(null);
  const [, force] = useState(0);
  const list: InstalledPlugin[] = (() => { void s.pluginTick; return listPlugins(); })();
  const err = (e: unknown) => s.notify(String((e as Error).message ?? e), 'err');
  const load = async (f: File) => {
    try {
      const pack = parsePlugin(await f.text());
      bootPlugins();
      s.installPluginPack(pack);
      force((x) => x + 1);
    } catch (e) { err(e); }
  };
  const saveSample = () => {
    download(new Blob([pluginJSON(samplePlugin())], { type: 'application/json' }), 'algammal-plugin-sample.json');
    s.notify('تم تنزيل ملف إضافة نموذجي — Sample plugin downloaded. Edit it, then load it back.', 'ok');
  };
  return (
    <Modal title={<span className="flex items-center gap-2"><Puzzle size={15} />Plugins · الإضافات</span>} onClose={onClose} width={620} footer={<Credits />}>
      <div dir="auto" className="text-[11.5px] text-dim leading-relaxed mb-3">
        الإضافات ملفات JSON بسيطة (بدون أكواد تنفيذية — آمنة وتعمل أوفلاين تماماً) تضيف <b className="text-fg">خامات</b> و<b className="text-fg">شعارات/أيقونات SVG</b> و<b className="text-fg">مؤثرات إضاءة</b>.
        الخامات تظهر فوراً في تبويب Materials، والأيقونات في مكتبة الأيقونات، والمؤثرات في قائمة المعرض أدناه.
      </div>
      <div className="flex gap-2 mb-3 flex-wrap">
        <input ref={file} type="file" accept=".json,application/json" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) load(f); e.target.value = ''; }} />
        <Btn variant="solid" onClick={() => file.current?.click()}><Upload size={13} />Load plugin (JSON)</Btn>
        <Btn variant="outline" onClick={saveSample}><ScrollText size={13} />Download sample / template</Btn>
      </div>
      {!list.length && (
        <div className="border border-dashed border-line rounded-lg p-6 text-center text-[12px] text-dim">
          <PackageOpen size={30} className="mx-auto mb-2 opacity-60" />
          لا توجد إضافات مثبتة بعد. نزّل ملف الإضافة النموذجي لتشاهد الصيغة، أو أنشئ ملفاً بنفسك وارفعُه.<br />
          <span className="text-[11px]">No plugins installed yet — download the sample to see the format.</span>
        </div>
      )}
      <div className="space-y-2.5">
        {list.map((p) => (
          <div key={p.id} className="border border-line rounded-lg bg-panel2/50 overflow-hidden">
            <div className="flex items-center gap-2 px-3 py-2 border-b border-line/70">
              <div className="flex-1 min-w-0">
                <div className="text-[12.5px] font-semibold text-fg truncate">{p.name} <span className="text-dim font-normal text-[10.5px]">· {p.count.materials} mat · {p.count.icons} icons · {p.count.effects} fx</span></div>
                <div className="text-[10px] text-dim truncate">{p.author ? `by ${p.author} · ` : ''}{p.desc || '—'}</div>
              </div>
              <Btn variant="outline" onClick={() => s.removePluginPack(p.id)} title="Remove plugin"><Trash2 size={12} />Remove</Btn>
            </div>
            {!!p.effects?.length && (
              <div className="px-3 py-2 flex flex-wrap gap-1.5 items-center">
                <span className="text-[10px] text-dim uppercase tracking-wide mr-1">Effects:</span>
                {p.effects.map((e, i) => (
                  <button key={i} onClick={() => s.applyPluginEffect(e)} className="text-[11px] px-2 py-1 rounded border border-line hover:border-accent hover:text-accent">{e.name}</button>
                ))}
              </div>
            )}
            {!!p.materials?.length && (
              <div className="px-3 pb-2 flex flex-wrap gap-1.5 items-center">
                <span className="text-[10px] text-dim uppercase tracking-wide mr-1">Materials:</span>
                {p.materials.map((m, i) => { const mm = s.userMaterials.find((u) => u.id === `plug-${p.id}-${i}`); return <button key={i} onClick={() => mm && s.applyMaterial(mm)} className="text-[11px] px-2 py-1 rounded border border-line hover:border-accent hover:text-accent flex items-center gap-1.5"><i className="w-3 h-3 rounded-sm border border-black/30" style={{ background: String(m.mat.faceColor || '#888') }} />{m.name}</button>; })}
              </div>
            )}
          </div>
        ))}
      </div>
    </Modal>
  );
}
