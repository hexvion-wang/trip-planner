import { useEffect, useId, type ReactNode } from 'react'
import { IconX } from '@tabler/icons-react'

/** 液態玻璃的折射濾鏡。只在 Chromium（Chrome、Edge）加 .refract；Safari 會解析但畫不出來，所以不給它用 */
export function LiquidFilter() {
  useEffect(() => {
    const brands = (navigator as Navigator & { userAgentData?: { brands: { brand: string }[] } }).userAgentData?.brands ?? []
    const chromium = brands.some((b) => /Chromium/i.test(b.brand))
    const calm = matchMedia('(prefers-reduced-motion: reduce), (prefers-reduced-transparency: reduce)').matches
    document.documentElement.classList.toggle('refract', chromium && !calm)
  }, [])
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
      <filter id="liquid" x="0" y="0" width="100%" height="100%">
        <feTurbulence type="fractalNoise" baseFrequency="0.012 0.02" numOctaves="2" seed="7" result="n" />
        <feGaussianBlur in="n" stdDeviation="2" result="nb" />
        <feDisplacementMap in="SourceGraphic" in2="nb" scale="26" xChannelSelector="R" yChannelSelector="G" />
      </filter>
    </svg>
  )
}

/** 從下方滑出的面板（表單用） */
export function Sheet({ title, onClose, children, actions }: { title: string; onClose: () => void; children: ReactNode; actions?: ReactNode }) {
  const titleId = useId()
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [onClose])
  return (
    <div className="sheet-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sheet glass" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <div className="sheet-grip" />
        <div className="sheet-head">
          <h2 id={titleId}>{title}</h2>
          {actions}
          <button type="button" className="icon-btn sm" onClick={onClose} aria-label="關閉">
            <IconX size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
      {hint && <small className="hint">{hint}</small>}
    </label>
  )
}

/** 分段按鈕（大家／只有我、分類…） */
export function Seg<T extends string>({ value, options, onChange, label, refract }: {
  value: T; options: { id: T; label: ReactNode }[]; onChange: (v: T) => void; label: string; refract?: boolean
}) {
  return (
    <div className={`seg glass${refract ? ' glass-refract' : ''}`} role="group" aria-label={label}>
      {options.map((o) => (
        <button type="button" key={o.id} aria-pressed={value === o.id} onClick={() => onChange(o.id)}>{o.label}</button>
      ))}
    </div>
  )
}

/** 這筆資料誰看得到：大家（同行成員）或只有我 */
export function ScopeField({ personal, onChange, disabled }: { personal: boolean; onChange: (p: boolean) => void; disabled?: boolean }) {
  return (
    <div className="field">
      <span>誰看得到</span>
      <div className="seg glass" role="group" aria-label="誰看得到">
        <button type="button" aria-pressed={!personal} disabled={disabled} onClick={() => onChange(false)}>大家</button>
        <button type="button" aria-pressed={personal} disabled={disabled} onClick={() => onChange(true)}>只有我</button>
      </div>
      <small className="hint">{personal ? '只有你自己看得到，旅伴看不到。' : '這趟旅程的成員都看得到、都能改。'}</small>
    </div>
  )
}

/** 圓形打勾按鈕 */
export function CheckButton({ checked, onClick, label, disabled }: { checked: boolean; onClick: () => void; label: string; disabled?: boolean }) {
  return (
    <button type="button" className="check" aria-pressed={checked} aria-label={label} onClick={onClick} disabled={disabled}>
      {checked && (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12l5 5L20 7" /></svg>
      )}
    </button>
  )
}

/** 外部連結（Google 地圖）：開新分頁，不帶來源網址 */
export function ExtLink({ href, className, label, children }: { href: string; className?: string; label?: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={className} aria-label={label}>
      {children}
    </a>
  )
}
