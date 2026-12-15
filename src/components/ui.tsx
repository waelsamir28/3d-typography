import { useState, type ReactNode } from 'react';
import { ChevronDown, X } from 'lucide-react';
import { cn } from '@/utils/cn';

export const lbl = 'text-[10.5px] text-dim uppercase tracking-wide';

export function Slider({ label, value, min, max, step = 0.01, onChange, unit, hint }: { label: string; value: number; min: number; max: number; step?: number; onChange: (v: number) => void; unit?: string; hint?: string }) {
  const dec = step >= 1 ? 0 : step >= 0.1 ? 1 : 2;
  return (
    <div className="mb-2" title={hint}>
      <div className="flex items-center justify-between mb-1">
        <span className="text-[11px] text-fg/90">{label}</span>
        <span className="flex items-center gap-0.5">
          <input type="number" value={Number.isFinite(value) ? +value.toFixed(3) : 0} min={min} max={max} step={step}
            onChange={(e) => { const v = parseFloat(e.target.value); if (Number.isFinite(v)) onChange(v); }}
            className="w-[58px] bg-panel2 border border-line rounded px-1 py-0.5 text-[11px] text-right text-fg outline-none focus:border-accent" />
          {unit && <span className="text-[10px] text-dim w-3">{unit}</span>}
        </span>
      </div>
      <input type="range" min={min} max={max} step={step} value={Math.min(max, Math.max(min, value))} onChange={(e) => onChange(parseFloat(parseFloat(e.target.value).toFixed(dec + 1)))} />
    </div>
  );
}

export function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div className="flex items-center justify-between mb-2 gap-2">
      <span className="text-[11px] text-fg/90">{label}</span>
      <span className="flex items-center gap-1.5">
        <input type="text" value={value} spellCheck={false} onChange={(e) => /^#[0-9a-fA-F]{6}$/.test(e.target.value) && onChange(e.target.value)} className="w-[64px] bg-panel2 border border-line rounded px-1 py-0.5 text-[10.5px] text-fg outline-none focus:border-accent font-mono" />
        <input type="color" value={value.length === 7 ? value : '#000000'} onChange={(e) => onChange(e.target.value)} />
      </span>
    </div>
  );
}

export function Toggle({ label, value, onChange, hint }: { label: string; value: boolean; onChange: (v: boolean) => void; hint?: string }) {
  return (
    <button onClick={() => onChange(!value)} title={hint} className="flex items-center justify-between w-full mb-2 group">
      <span className="text-[11px] text-fg/90">{label}</span>
      <span className={cn('w-8 h-[17px] rounded-full relative transition-colors border', value ? 'bg-accent border-accent' : 'bg-panel2 border-line')}>
        <span className={cn('absolute top-[2px] w-[11px] h-[11px] rounded-full transition-all', value ? 'left-[17px] bg-onaccent' : 'left-[2px] bg-dim')} />
      </span>
    </button>
  );
}

export function Select<T extends string>({ label, value, options, onChange }: { label?: string; value: T; options: { value: T; label: string }[] | readonly T[]; onChange: (v: T) => void }) {
  const opts = (options as readonly unknown[]).map((o) => (typeof o === 'string' ? { value: o as T, label: o as string } : (o as { value: T; label: string })));
  return (
    <div className="flex items-center justify-between mb-2 gap-2">
      {label && <span className="text-[11px] text-fg/90 shrink-0">{label}</span>}
      <select value={value} onChange={(e) => onChange(e.target.value as T)} className="bg-panel2 border border-line rounded px-1.5 py-1 text-[11px] text-fg outline-none focus:border-accent min-w-0 flex-1 max-w-[190px]">
        {opts.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </div>
  );
}

export function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: ReactNode; title?: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="flex bg-panel2 border border-line rounded-md p-0.5 mb-2 gap-0.5">
      {options.map((o) => (
        <button key={o.value} title={o.title} onClick={() => onChange(o.value)} className={cn('flex-1 py-1 rounded text-[11px] flex items-center justify-center gap-1 transition-colors', value === o.value ? 'bg-accent text-onaccent font-semibold' : 'text-dim hover:text-fg')}>{o.label}</button>
      ))}
    </div>
  );
}

export function Section({ title, children, open: o = true, right }: { title: string; children: ReactNode; open?: boolean; right?: ReactNode }) {
  const [open, setOpen] = useState(o);
  return (
    <div className="border-b border-line/70">
      <button onClick={() => setOpen(!open)} className="w-full flex items-center justify-between px-3 py-2 text-[11px] font-semibold tracking-wide uppercase text-accent hover:bg-panel2/60">
        <span>{title}</span><span className="flex items-center gap-2">{right}<ChevronDown size={13} className={cn('transition-transform', !open && '-rotate-90')} /></span>
      </button>
      {open && <div className="px-3 pb-2 pt-1">{children}</div>}
    </div>
  );
}

export function Btn({ children, onClick, active, title, className, disabled, variant = 'ghost' }: { children: ReactNode; onClick?: () => void; active?: boolean; title?: string; className?: string; disabled?: boolean; variant?: 'ghost' | 'solid' | 'outline' }) {
  return (
    <button disabled={disabled} title={title} onClick={onClick}
      className={cn('inline-flex items-center justify-center gap-1.5 rounded-md text-[11.5px] transition-all disabled:opacity-40 disabled:pointer-events-none select-none',
        variant === 'solid' ? 'bg-accent text-onaccent font-semibold px-3 py-1.5 hover:brightness-110 shadow-[0_0_14px_var(--glow)]' : variant === 'outline' ? 'border border-line px-2.5 py-1.5 text-fg hover:border-accent hover:text-accent' : 'px-2 py-1.5 text-fg/80 hover:bg-panel2 hover:text-fg',
        active && 'bg-panel2 text-accent ring-1 ring-accent/60', className)}>{children}</button>
  );
}

export function Modal({ title, onClose, children, width = 520, footer }: { title: ReactNode; onClose: () => void; children: ReactNode; width?: number; footer?: ReactNode }) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="bg-panel border border-line rounded-xl shadow-[0_20px_80px_rgba(0,0,0,.6)] max-h-[92vh] flex flex-col fade-up" style={{ width }}>
        <div className="flex items-center justify-between px-4 py-3 border-b border-line">
          <div className="text-[13px] font-semibold text-accent">{title}</div>
          <button onClick={onClose} className="text-dim hover:text-fg"><X size={16} /></button>
        </div>
        <div className="overflow-auto p-4 flex-1">{children}</div>
        {footer && <div className="border-t border-line px-4 py-2">{footer}</div>}
      </div>
    </div>
  );
}

/** Mandatory footer — exact wording requested by the client */
export function Credits({ className }: { className?: string }) {
  return (
    <div dir="rtl" className={cn('text-center leading-[1.55] select-none', className)}>
      <div className="text-[10.5px] text-dim">جميع الحقوق محفوظة | 2026 - 2027</div>
      <div className="text-[10.5px] text-dim">تطوير وبرمجة م / وائل الجمال | 01222355769</div>
    </div>
  );
}
