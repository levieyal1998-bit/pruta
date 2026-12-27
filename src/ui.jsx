import { useEffect, useRef } from 'preact/hooks'
import {
  ShoppingBasket, Utensils, House, ReceiptText, Car, HeartPulse, Ticket, ShoppingBag, Plane, Repeat, Gift, Sofa,
  Ellipsis, Briefcase, Store, Undo2, X, GraduationCap, PawPrint,
} from 'lucide-preact'

export const CATS = {
  expense: [
    ['groceries', 'סופר', ShoppingBasket], ['eatout', 'אוכל בחוץ', Utensils], ['housing', 'דיור', House], ['bills', 'חשבונות', ReceiptText],
    ['car', 'רכב ודלק', Car], ['shopping', 'קניות', ShoppingBag], ['fun', 'בילויים', Ticket], ['health', 'בריאות', HeartPulse],
    ['home', 'לבית', Sofa], ['subs', 'מנויים', Repeat], ['travel', 'חופשות', Plane], ['gifts', 'מתנות', Gift],
    ['learning', 'לימודים', GraduationCap], ['pets', 'חיות', PawPrint], ['other', 'אחר', Ellipsis],
  ],
  income: [
    ['salary', 'משכורת', Briefcase], ['business', 'עסק', Store], ['refund', 'החזר', Undo2], ['gift_in', 'מתנה', Gift], ['other_in', 'אחר', Ellipsis],
  ],
}
const INK = '#1b1a3d', W = '#fff'
/** One colour per category, used everywhere it appears: icon, bar and the month coin. [fill, icon] */
const COLORS = {
  groceries: ['#1fbf7a', INK], eatout: ['#ff8f2b', INK], housing: ['#6f86ff', INK], bills: ['#ffcb3d', INK], car: ['#e5383b', W],
  shopping: ['#ff74ad', INK], fun: ['#8b4dff', W], health: ['#35c9dc', INK], home: ['#a8663a', W], subs: ['#4b3fa8', W],
  travel: ['#0a86c9', W], gifts: ['#c2258f', W], learning: ['#0b7d6a', W], pets: ['#b6d334', INK], other: ['#8583a0', INK],
  salary: ['#1fbf7a', INK], business: ['#35c9dc', INK], refund: ['#ffcb3d', INK], gift_in: ['#ff74ad', INK], other_in: ['#8583a0', INK],
}
export const catColor = (k) => (COLORS[k] ?? COLORS.other)[0]
const index = Object.fromEntries([...CATS.expense, ...CATS.income].map((c) => [c[0], c]))
export const catName = (k) => index[k]?.[1] ?? 'אחר'
export const Disc = ({ c, f = INK, children }) => <span class="ic" style={{ '--c': c, '--f': f }} aria-hidden="true">{children}</span>
export const CatIcon = ({ k, size = 21 }) => { const I = index[k]?.[2] ?? Ellipsis; const [c, f] = COLORS[k] ?? COLORS.other; return <Disc c={c} f={f}><I size={size} strokeWidth={1.9} /></Disc> }

const f0 = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 })
const f2 = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
export const plain = (n, exact) => (exact && Math.round(n * 100) % 100 ? f2 : f0).format(Math.abs(n))
/** Text form for sentences; isolates keep the sign and symbol on the right side in RTL. */
export const shekel = (n, exact) => `\u2066${n < 0 && Math.round(n) !== 0 ? '\u2212' : ''}₪${plain(n, exact)}\u2069`
export const Money = ({ n, exact, sign, class: c = '' }) => (
  <span class={'money ' + c} dir="ltr">
    {n < 0 && Math.round(n * 100) !== 0 ? '\u2212' : sign ? '+' : ''}<span class="cur">₪</span>{plain(n, exact)}
  </span>
)

export function Sheet({ title, onClose, children, tall, entry }) {
  const ref = useRef()
  useEffect(() => {
    const d = ref.current
    d.showModal()
    document.documentElement.classList.add('locked')
    return () => { document.documentElement.classList.remove('locked') }
  }, [])
  return (
    <dialog ref={ref} class={'sheet' + (tall ? ' tall' : '') + (entry ? ' entry' : '')} aria-label={title}
      onCancel={(e) => { e.preventDefault(); onClose() }}
      onClick={(e) => { if (e.target === ref.current) onClose() }}>
      <div class="sheet-in">
        <header class="sheet-head">
          <h2>{title}</h2>
          <button class="icon-btn" onClick={onClose} aria-label="סגירה"><X size={22} strokeWidth={1.6} /></button>
        </header>
        {children}
      </div>
    </dialog>
  )
}

export const Seg = ({ value, options, onChange, label }) => (
  <div class="seg" role="group" aria-label={label}>
    {options.map(([k, t]) => <button key={k} type="button" aria-pressed={value === k} onClick={() => onChange(k)}>{t}</button>)}
  </div>
)

export const Bar = ({ part, over, c }) => (
  <span class={'bar' + (over ? ' over' : '')} style={c && { '--c': c }} aria-hidden="true"><i style={{ width: Math.min(100, Math.max(0, part * 100)) + '%' }} /></span>
)

/** The month as a coin: each ridge on the milled edge is a day, and its length is what was spent that day,
 * and its colours are what the money went on. */
export function Coin({ days, today, byDay, dayCats, alarm, selected, onSelect, children }) {
  const max = Math.max(1, ...Object.values(byDay))
  const C = 180, R0 = 122, step = (Math.PI * 2) / days
  const dot = (s, c) => <circle class="today-dot" cx={C + s * 110} cy={C + c * 110} r="3" />
  const pick = (e) => {
    if (!onSelect) return
    const b = e.currentTarget.getBoundingClientRect()
    const x = ((e.clientX - b.left) / b.width) * 360 - C, y = ((e.clientY - b.top) / b.height) * 360 - C
    const r = Math.hypot(x, y)
    if (r < 108) return onSelect(null)
    let a = Math.atan2(x, -y); if (a < 0) a += Math.PI * 2
    const d = Math.min(days, Math.floor(a / step) + 1)
    onSelect(d > today || d === selected ? null : d)
  }
  const key = (e) => {
    if (!onSelect) return
    const cur = selected ?? today
    if (e.key === 'ArrowLeft') { e.preventDefault(); onSelect(Math.min(today, cur + 1)) }
    if (e.key === 'ArrowRight') { e.preventDefault(); onSelect(Math.max(1, cur - 1)) }
    if (e.key === 'Escape') onSelect(null)
  }
  return (
    <div class={'coin' + (alarm ? ' alarm' : '')}>
      <svg viewBox="0 0 360 360" onClick={pick} onKeyDown={key} tabIndex={onSelect ? 0 : undefined} role={onSelect ? 'group' : 'presentation'}
        aria-label={onSelect ? 'הוצאות לפי יום בחודש. חצים למעבר בין ימים' : undefined}>
        <circle cx={C} cy={C} r="104" class="coin-face" />
        {Array.from({ length: days }, (_, i) => {
          const d = i + 1, a = (i + 0.5) * step, v = byDay[d] ?? 0
          const s = Math.sin(a), c = -Math.cos(a)
          const cls = 'ridge' + (d > today ? ' future' : !v ? ' none' : '') + (selected && d !== selected && d <= today ? ' dim' : '')
          const line = (len, color) => <line key={len} class={cls} stroke={color} x1={C + s * R0} y1={C + c * R0} x2={C + s * (R0 + len)} y2={C + c * (R0 + len)} />
          if (d > today || !v) return <g key={d}>{line(1)}{d === today && dot(s, c)}</g>
          // biggest category sits nearest the coin; longer strokes are drawn first and shorter ones on top
          const full = 8 + Math.sqrt(v / max) * 40
          let acc = 0
          const parts = Object.entries(dayCats[d]).sort((x, y) => y[1] - x[1]).map(([k, n]) => [k, (acc += n / v)]).reverse()
          return <g key={d}>{parts.map(([k, end]) => line(full * end, catColor(k)))}{d === today && dot(s, c)}</g>
        })}
      </svg>
      <div class="coin-text" aria-live="polite">{children}</div>
    </div>
  )
}

export function Field({ label, hint, ...p }) {
  return <label class="field"><span>{label}</span><input {...p} />{hint && <small>{hint}</small>}</label>
}
export const digits = (s) => { const n = parseFloat(String(s).replace(/[^\d.]/g, '')); return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0 }
