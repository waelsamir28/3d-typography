import { useEffect, useState } from 'react';
import { startBoot } from '@/lib/bootstrap';
import { useStore } from '@/lib/store';
import { Credits } from './ui';
import { cn } from '@/utils/cn';

const STAGES = ['Initializing 3D Engine', 'Loading Materials & Presets', 'Preparing Workspace'];

export function Splash({ onDone }: { onDone: () => void }) {
  const [pct, setPct] = useState(0); const [label, setLabel] = useState(STAGES[0]);
  const [err, setErr] = useState<string | null>(null); const [leaving, setLeaving] = useState(false);
  const logo = useStore((s) => s.thumbs['logo']);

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
        <div className="relative w-full max-w-[760px] aspect-[1000/340] flex items-center justify-center">
          {logo ? (
            <div className="logo-in relative w-full h-full overflow-hidden" style={{ maskImage: 'radial-gradient(ellipse at center, #000 55%, transparent 92%)' }}>
              <img src={logo} alt="ALGAMMAL 3D DESIGN" className="w-full h-full object-contain" draggable={false} />
              <div className="shine-bar" />
            </div>
          ) : (
            <div className="logo-in text-center"><div className="gold-text text-[64px] leading-none font-black tracking-wider" style={{ fontFamily: 'Impact, Anton, sans-serif' }}>ALGAMMAL</div><div className="text-[#d9c28a] tracking-[.5em] text-sm mt-2">3D DESIGN STUDIO</div></div>
          )}
        </div>
        <div className="fade-up text-[11px] tracking-[.35em] uppercase text-[#a8956a] mt-2" style={{ animationDelay: '.5s' }}>Professional 3D Typography &amp; Graphic Design Engine</div>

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
