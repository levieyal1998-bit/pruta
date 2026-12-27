import { useEffect, useRef, useState } from 'preact/hooks'
import { catColor } from './ui.jsx'

export const TAGLINE = 'מפרוטה קטנה לחלום גדול'
const KEYS = ['groceries', 'eatout', 'fun', 'bills', 'shopping', 'health', 'car', 'housing']
const LEN = [18, 30, 14, 38, 22, 44, 16, 28, 34, 12, 40, 20, 26, 46, 15, 32, 24, 36, 13, 42, 19, 29, 35, 17, 45, 23, 31, 48]
const seen = () => { try { return sessionStorage.getItem('intro') } catch { return null } }
const still = matchMedia('(prefers-reduced-motion: reduce)').matches

/** Plays once per launch: the coin rolls in, its ridges open, then it glides into the coin on the page behind. */
export function Intro() {
  const [on, setOn] = useState(!seen())
  const [leaving, setLeaving] = useState(false)
  const box = useRef(), left = useRef(false)
  const leave = () => {
    if (left.current) return
    left.current = true
    try { sessionStorage.setItem('intro', '1') } catch {}
    const from = box.current?.querySelector('.in-face')?.getBoundingClientRect()
    const to = document.querySelector('.page .coin-face, .auth .coin-face')?.getBoundingClientRect()
    if (from && to && from.width && !still) {
      const x = to.left + to.width / 2 - (from.left + from.width / 2), y = to.top + to.height / 2 - (from.top + from.height / 2)
      box.current.querySelector('.in-coin').style.transform = `translate(${x}px, ${y}px) scale(${to.width / from.width})`
    }
    setLeaving(true)
    setTimeout(() => setOn(false), still ? 0 : 520)
  }
  useEffect(() => { if (!on) return; const t = setTimeout(leave, still ? 1400 : 2500); return () => clearTimeout(t) }, [])
  if (!on) return null
  return (
    <div ref={box} class={'intro' + (leaving ? ' leaving' : '')} onClick={leave} role="img" aria-label={'פרוטה. ' + TAGLINE}>
      <div class="in-coin">
        <svg viewBox="0 0 360 360" aria-hidden="true">
          {LEN.map((l, i) => {
            const a = ((i + 0.5) / LEN.length) * Math.PI * 2, s = Math.sin(a), c = -Math.cos(a)
            return <line key={i} pathLength="1" stroke={catColor(KEYS[(i * 3) % 8])} style={{ animationDelay: 780 + i * 20 + 'ms' }}
              x1={180 + s * 122} y1={180 + c * 122} x2={180 + s * (122 + l)} y2={180 + c * (122 + l)} />
          })}
        </svg>
        <div class="in-roll"><div class="in-face"><strong>פרוטה</strong></div></div>
      </div>
      <p>{TAGLINE}</p>
    </div>
  )
}
