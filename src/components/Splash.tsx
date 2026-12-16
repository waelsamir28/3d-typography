import { useEffect, useState } from 'react';
import { startBoot } from '@/lib/bootstrap';
import logoUrl from '@/assets/logo.png';
import { useStore } from '@/lib/store';
import { Credits } from './ui';
import { cn } from '@/utils/cn';

const STAGES = ['Initializing 3D Engine', 'Loading Materials & Presets', 'Preparing Workspace'];

export function Splash({ onDone }: { onDone: () => void }) {
  const [pct, setPct] = useState(0); const [label, setLabel] = useState(STAGES[0]);
  const [err, setErr] = useState<string | null>(null); const [leaving, setLeaving] = useState(false);
  const logo3d = useStore((s) => s.thumbs['applogo3d']);

  useEffect(() => {
    let alive = true;
    startBoot((p, l) => { if (alive) { setPct(p); setLabel(l); } }).then((r) => {
      if (!alive) return;
      if (!r.ok) { setErr(r.error ?? 'Unknown error'); return; }
      setPct(100); setLeaving(true); setTimeout(onDone, 380);
    });
    return () => { alive = false; };
  }, [onDone]);

  const stage = STAGES.indexOf(label);
  return (
    <div className={cn('fixed inset-0 z-50 flex flex-col items-center justify-between transition-opacity duration-[380ms]', leaving ? 'opacity-0' : 'opacity-100')}
      style={{ background: 'radial-gradient(ellipse at 50% 38%, #1d1710 0%, #0a0806 48%, #030303 100%)' }}>
      <div className="absolute inset-0 pointer-events-none opacity-[.07]" style={{ backgroundImage: 'linear-gradient(#d4af37 1px, transparent 1px), linear-gradient(90deg, #d4af37 1px, transparent 1px)', backgroundSize: '56px 56px', maskImage: 'radial-gradient(ellipse at center, #000 10%, transparent 70%)' }} />
      <div />
      <div className="relative flex flex-col items-center w-full px-6">
        <div className="relative w-full max-w-[560px] aspect-square flex items-center justify-center" style={{ perspective: '900px' }}>
          {/* soft volumetric glow behind the logo */}
          <div className="absolute inset-[14%] rounded-full blur-3xl opacity-60 pointer-events-none" style={{ background: 'radial-gradient(circle at 50% 45%, rgba(255,90,102,.45), rgba(255,178,80,.22) 45%, transparent 72%)' }} />
          <div className="logo3d-float relative w-[86%] h-[86%] flex items-center justify-center">
            {logo3d ? (
              <img src={logo3d} alt="ALGAMMAL 3D DESIGN STUDIO" className="w-full h-full object-contain logo-in drop-shadow-[0_24px_40px_rgba(0,0,0,.65)]" draggable={false} />
            ) : (
              <img src={logoUrl} alt="ALGAMMAL 3D DESIGN STUDIO" className="w-[78%] h-[78%] object-contain logo-in drop-shadow-[0_24px_40px_rgba(0,0,0,.65)]" draggable={false} />
            )}
            <div className="shine-bar" />
          </div>
          {/* floor reflection */}
          <div className="absolute left-1/2 -translate-x-1/2 bottom-[3%] w-[62%] h-[10%] rounded-[50%] blur-xl opacity-70 pointer-events-none" style={{ background: 'radial-gradient(ellipse at center, rgba(255,90,102,.45), transparent 70%)' }} />
        </div>
        <div className="fade-up text-[16px] tracking-[.3em] font-bold gold-text mt-3" style={{ animationDelay: '.45s' }}>ALGAMMAL 3D DESIGN STUDIO</div>
        <div className="fade-up text-[11px] tracking-[.35em] uppercase text-[#a8956a] mt-1.5" style={{ animationDelay: '.6s' }}>Professional 3D Typography &amp; Graphic Design Engine</div>

        <div className="w-full max-w-[460px] mt-9 fade-up" style={{ animationDelay: '.7s' }}>
          <div className="flex justify-between items-end mb-2">
            <span className="text-[12px] text-[#e7d7a8] tracking-wide">{err ? 'Startup failed' : label}<span className="inline-block w-5 text-left animate-pulse">{err ? '' : '…'}</span></span>
            <span className="text-[22px] font-light tabular-nums text-[#f6dc84]">{pct}<span className="text-xs">%</span></span>
          </div>
          <div className="h-[6px] rounded-full bg-[#1c1710] overflow-hidden border border-[#3a2f17]">
            <div className="h-full rounded-full transition-[width] duration-200" style={{ width: `${pct}%`, background: 'linear-gradient(90deg,#8a5a0d,#e2a929,#fff3b8)', boxShadow: '0 0 14px rgba(226,169,41,.8)' }} />
          </div>
          <div className="flex justify-between mt-3 text-[10px] tracking-wide">
            {STAGES.map((s, i) => <span key={s} className={cn('transition-colors', i < stage || pct === 100 ? 'text-[#d4af37]' : i === stage ? 'text-[#f1e2b5]' : 'text-[#5d5640]')}>{i < stage || pct === 100 ? '✓ ' : '• '}{s}</span>)}
          </div>
          {err && <div className="mt-5 text-center text-red-300 text-xs bg-red-950/40 border border-red-900 rounded-lg p-3">{err}<div className="mt-2"><button className="underline" onClick={() => location.reload()}>Retry</button></div></div>}
        </div>
      </div>
      <div className="pb-4"><Credits /></div>
    </div>
  );
}
