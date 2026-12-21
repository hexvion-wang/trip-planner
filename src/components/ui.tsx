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

/** 外部連結（Google 地圖）：開新分頁，不帶來源網址 */
export function ExtLink({ href, className, label, children }: { href: string; className?: string; label?: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={className} aria-label={label}>
      {children}
    </a>
  )
}
