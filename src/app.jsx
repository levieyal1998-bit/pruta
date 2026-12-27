import { render } from 'preact'
import { useEffect, useMemo, useRef, useState } from 'preact/hooks'
import { signal } from '@preact/signals'
import { House, List, Target, BookOpen, Plus, ChevronRight, ChevronLeft, Lock, Delete, Check, Trash2, Settings, CloudOff, UserPlus, Pencil, Clock, PiggyBank, GraduationCap, Landmark, ChartLine, Percent, ShieldAlert } from 'lucide-preact'
import * as S from './store.js'
import { CATS, CatIcon, catName, catColor, Disc, Money, shekel, Sheet, Seg, Bar, Coin, Field, digits } from './ui.jsx'
import { Intro, TAGLINE } from './intro.jsx'
import { LESSONS, CHECKED } from './lessons.jsx'

const tab = signal('home')
const scope = signal('shared')
const month = signal(S.thisMonth())
const sheet = signal(null)
const open = (type, props = {}) => (sheet.value = { type, ...props, key: Math.random() })
const close = () => (sheet.value = null)
const go = (t) => { tab.value = t; scrollTo(0, 0) }

const mName = (m, year) => S.parse(m + '-01').toLocaleDateString('he-IL', year ? { month: 'long', year: 'numeric' } : { month: 'long' })
const dayName = (d) => {
  if (d === S.iso()) return 'היום'
  const y = new Date(); y.setDate(y.getDate() - 1)
  if (d === S.iso(y)) return 'אתמול'
  return S.parse(d).toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'long' })
}
S.setPartnerAdd((t) => S.say(`${S.nameOf(t.user_id)}: ${t.note || catName(t.category)}, ${shekel(t.amount, true)}`))

/* ============ sign in ============ */
function Auth() {
  const invited = useMemo(() => new URLSearchParams(location.hash.slice(1)).get('invite') ?? '', [])
  const [mode, setMode] = useState(invited ? 'join' : 'in')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (e) => {
    e.preventDefault()
    const v = Object.fromEntries(new FormData(e.currentTarget))
    setErr(''); setBusy(true)
    const r = mode === 'in' ? await S.signIn(v.email, v.password) : await S.join(v)
    setBusy(false)
    if (r) setErr(r)
    else if (location.hash) history.replaceState(null, '', location.pathname)
  }
  return (
    <main class="auth">
      <div class="auth-coin"><Coin days={30} today={30} byDay={AUTH_DAYS} dayCats={AUTH_CATS}><strong class="wordmark">פרוטה</strong></Coin></div>
      <h1>{mode === 'in' ? TAGLINE : 'פותחים חשבון'}</h1>
      <form onSubmit={submit} key={mode}>
        {mode === 'join' && <>
          <Field label="קוד הזמנה" name="code" defaultValue={invited} required autocapitalize="characters" autocomplete="off" dir="ltr" />
          <Field label="איך קוראים לך" name="name" required maxLength={40} autocomplete="given-name" />
        </>}
        <Field label="מייל" name="email" type="email" required autocomplete="email" inputmode="email" dir="ltr" />
        <Field label="סיסמה" name="password" type="password" required minLength={mode === 'in' ? undefined : 8} dir="ltr"
          autocomplete={mode === 'in' ? 'current-password' : 'new-password'} hint={mode === 'join' ? 'לפחות 8 תווים' : null} />
        {err && <p class="err" role="alert">{err}</p>}
        <button class="primary" disabled={busy}>{busy ? 'רגע…' : mode === 'in' ? 'כניסה' : 'פתיחת חשבון'}</button>
      </form>
      <button class="link" onClick={() => { setErr(''); setMode(mode === 'in' ? 'join' : 'in') }}>
        {mode === 'in' ? 'יש לי קוד הזמנה' : 'כבר יש לי חשבון'}
      </button>
    </main>
  )
}
const AUTH_DAYS = Object.fromEntries([3, 8, 2, 14, 6, 21, 4, 5, 30, 9, 3, 12, 7, 2, 18, 5, 8, 26, 3, 11, 6, 4, 15, 9, 2, 20, 7, 5, 10, 34].map((v, i) => [i + 1, v]))
const AUTH_KEYS = ['groceries', 'eatout', 'fun', 'housing', 'shopping', 'bills', 'car', 'health']
const AUTH_CATS = Object.fromEntries(Object.entries(AUTH_DAYS).map(([d, v]) => [d, { [AUTH_KEYS[(d * 5) % 8]]: v * 0.6, [AUTH_KEYS[(d * 3 + 1) % 8]]: v * 0.4 }]))

/* ============ home ============ */
function advice(sc, d, limit, today, days) {
  if (!d.list.length) return null
  if (limit && d.spent > limit) return `עברתם את התקרה ב־${shekel(d.spent - limit)}. כדאי לבדוק אם התקרה ריאלית או מה אפשר לדחות לחודש הבא.`
  const prev = S.monthData(sc, S.shiftMonth(S.thisMonth(), -1))
  // compare only like with like: the same number of days last month
  const prevCat = {}
  for (const t of prev.list) if (t.kind === 'expense' && +t.occurred_on.slice(8) <= today) prevCat[t.category] = (prevCat[t.category] ?? 0) + t.amount
  const jump = Object.entries(d.byCat).map(([k, v]) => [k, v - (prevCat[k] ?? 0), prevCat[k] ?? 0])
    .filter(([, diff, was]) => was > 0 && diff > 100 && diff / was > 0.25).sort((a, b) => b[1] - a[1])[0]
  if (jump) return `על ${catName(jump[0])} הוצאתם ${shekel(jump[1])} יותר מאשר עד אותו יום בחודש שעבר.`
  if (limit && today < days) {
    const left = (limit - d.spent) / (days - today + 1), pace = d.spent / today
    if (today >= 7 && pace > left * 1.3) return `עד עכשיו הוצאתם בממוצע ${shekel(pace)} ביום. כדי להישאר בתקרה, צריך לרדת ל־${shekel(left)}.`
  }
  if (d.income > d.spent && today >= 20) return `נשארו ${shekel(d.income - d.spent)} מההכנסות של החודש. זה זמן טוב להעביר חלק ליעד.`
  return null
}

const big = (n) => 'big' + (Math.abs(n) >= 99999.5 ? ' l6' : Math.abs(n) >= 9999.5 ? ' l5' : '')
function Home() {
  const sc = scope.value, m = S.thisMonth(), today = new Date().getDate(), days = S.daysIn(m)
  const [day, setDay] = useState(null)
  const d = S.monthData(sc, m), limit = S.limitFor(sc), left = limit - d.spent
  const tip = advice(sc, d, limit, today, days)
  const cats = Object.entries(d.byCat).sort((a, b) => b[1] - a[1]).slice(0, 4)
  const top = cats[0]?.[1] ?? 1
  const recent = S.allTx.value.filter((t) => S.inScope(t, sc)).slice(0, 5)
  const nLeft = days - today + 1
  return <>
    <Head title={mName(m)} />
    <Seg label="איזה כסף להציג" value={sc} onChange={(v) => { scope.value = v; setDay(null) }} options={[['shared', 'שלנו'], ['mine', 'רק שלי']]} />
    <Coin days={days} today={today} byDay={d.byDay} dayCats={d.dayCats} alarm={limit > 0 && left < 0 && !day} selected={day} onSelect={setDay}>
      {day ? <>
        <span>{day === today ? 'היום' : `${day} ב${mName(m)}`}</span><Money n={d.byDay[day] ?? 0} class={big(d.byDay[day] ?? 0)} /><span>יצאו</span>
      </> : limit ? <>
        <span>{left >= 0 ? 'נשאר לחודש' : 'מעל התקרה'}</span><Money n={Math.abs(left)} class={big(left)} />
        <span>{left >= 0 ? <>עוד {nLeft === 1 ? 'יום אחד' : `${nLeft} ימים`}, {shekel(left / nLeft)} ליום</> : <>מתוך {shekel(limit)}</>}</span>
      </> : <>
        <span>יצאו החודש</span><Money n={d.spent} class={big(d.spent)} />
        <button class="link small" onClick={() => open('budget', { sc, cat: 'total' })}>לקבוע תקרה</button>
      </>}
    </Coin>
    <div class="flow">
      <div><span>נכנס</span><Money n={d.income} /></div>
      <div><span>יצא</span><Money n={d.spent} /></div>
      <div><span>{d.income - d.spent >= 0 ? 'נשאר' : 'חסר'}</span><Money n={Math.abs(d.income - d.spent)} class={d.income < d.spent && d.income ? 'warn' : ''} /></div>
    </div>
    {sc === 'mine' && <p class="quiet"><Lock size={15} /> האזור הזה מופיע רק אצלך</p>}
    {tip && <p class="tip">{tip}</p>}
    {!S.partner.value && sc === 'shared' && S.ready.value && <button class="row-btn" onClick={() => open('settings')}><UserPlus size={20} strokeWidth={1.6} /><span>להזמין את הטלפון השני</span><ChevronLeft size={18} /></button>}
    {cats.length > 0 && <section>
      <h2>לאן הלך הכסף</h2>
      <ul class="cats">{cats.map(([k, v]) => <CatRow key={k} k={k} v={v} limit={S.limitFor(sc, k)} top={top} onClick={() => open('budget', { sc, cat: k })} />)}</ul>
    </section>}
    <section>
      <h2>תנועות אחרונות</h2>
      {recent.length ? <ul class="txs">{recent.map((t) => <TxRow key={t.id} t={t} date />)}</ul>
        : <p class="empty">עוד אין כאן תנועות. לחצו על הפלוס והוסיפו את ההוצאה האחרונה שלכם.</p>}
      {recent.length === 5 && <button class="link" onClick={() => { month.value = m; go('list') }}>לכל התנועות</button>}
    </section>
  </>
}

const CatRow = ({ k, v, limit, top, onClick }) => (
  <li><button onClick={onClick} aria-label={`${catName(k)}, ${shekel(v)}${limit ? ` מתוך ${shekel(limit)}` : ''}. עריכת תקרה`}>
    <CatIcon k={k} />
    <span class="cat-mid"><span class="cat-line"><b>{catName(k)}</b><span><Money n={v} class={limit && v > limit ? 'warn' : ''} />{limit > 0 && <small> מתוך {shekel(limit)}</small>}</span></span>
      <Bar part={limit ? v / limit : v / top} over={limit > 0 && v > limit} c={catColor(k)} /></span>
  </button></li>
)
const TxRow = ({ t, date }) => (
  <li><button onClick={() => open('tx', { t })}>
    <CatIcon k={t.category} />
    <span class="tx-mid"><b>{t.note || catName(t.category)}</b><small>{[t.note && catName(t.category), date && dayName(t.occurred_on), S.partner.value && !t.is_private && S.nameOf(t.user_id)].filter(Boolean).join(', ')}{t._pending && ' (ממתין לסנכרון)'}</small></span>
    {t.is_private && <Lock size={14} aria-label="פרטי" class="lock" />}
    <Money n={t.amount} exact sign={t.kind === 'income'} class={t.kind === 'income' ? 'good' : ''} />
  </button></li>
)

function Head({ title, children }) {
  return <header class="top"><h1>{title}</h1>{children}
    <button class="icon-btn" onClick={() => open('settings')} aria-label="הגדרות"><Settings size={22} strokeWidth={1.6} /></button></header>
}

/* ============ transactions ============ */
function Transactions() {
  const m = month.value
  const [filter, setFilter] = useState('all'), [cat, setCat] = useState(null)
  const base = S.allTx.value.filter((t) => S.monthOf(t.occurred_on) === m && (filter === 'all' || S.inScope(t, filter)))
  const byCat = {}
  for (const t of base) if (t.kind === 'expense') byCat[t.category] = (byCat[t.category] ?? 0) + t.amount
  const cats = Object.entries(byCat).sort((a, b) => b[1] - a[1])
  const sel = cat && byCat[cat] ? cat : null
  const list = sel ? base.filter((t) => t.category === sel) : base
  const byDate = []
  for (const t of list) { if (byDate.at(-1)?.d !== t.occurred_on) byDate.push({ d: t.occurred_on, items: [] }); byDate.at(-1).items.push(t) }
  const spent = S.sum(base.filter((t) => t.kind === 'expense')), income = S.sum(base.filter((t) => t.kind === 'income'))
  return <>
    <Head title="תנועות" />
    <div class="month">
      <button class="icon-btn" aria-label="החודש הקודם" onClick={() => (month.value = S.shiftMonth(m, -1))}><ChevronRight size={22} /></button>
      <strong>{mName(m, true)}</strong>
      <button class="icon-btn" aria-label="החודש הבא" disabled={m >= S.thisMonth()} onClick={() => (month.value = S.shiftMonth(m, 1))}><ChevronLeft size={22} /></button>
    </div>
    <Seg label="סינון" value={filter} onChange={(v) => { setFilter(v); setCat(null) }} options={[['all', 'הכול'], ['shared', 'שלנו'], ['mine', 'רק שלי']]} />
    <div class="flow"><div><span>נכנס</span><Money n={income} /></div><div><span>יצא</span><Money n={spent} /></div></div>
    {cats.length > 1 && <div class="chips" role="group" aria-label="סינון לפי קטגוריה">{cats.map(([k, v]) =>
      <button key={k} style={{ '--c': catColor(k) }} aria-pressed={sel === k} onClick={() => setCat(sel === k ? null : k)}>{catName(k)} <Money n={v} /></button>)}</div>}
    {byDate.map(({ d, items }) => <section key={d} class="day"><h2>{dayName(d)}</h2><ul class="txs">{items.map((t) => <TxRow key={t.id} t={t} />)}</ul></section>)}
    {!byDate.length && <p class="empty">אין תנועות ב{mName(m)}. אפשר להוסיף תנועה בתאריך קודם דרך כפתור הפלוס.</p>}
  </>
}

/* ============ plan ============ */
function Plan() {
  const sc = scope.value, d = S.monthData(sc, S.thisMonth()), owner = S.ownerFor(sc), limit = S.limitFor(sc)
  const catLimits = S.budgets.value.filter((b) => b.owner_id === owner && b.category !== 'total').sort((a, b) => b.amount - a.amount)
  const goals = S.goals.value.filter((g) => g.owner_id === owner)
  const allocated = S.sum(catLimits)
  return <>
    <Head title="תוכנית" />
    <Seg label="איזה כסף להציג" value={sc} onChange={(v) => (scope.value = v)} options={[['shared', 'שלנו'], ['mine', 'רק שלי']]} />
    <section>
      <h2>תקרה לחודש</h2>
      {limit ? <button class="total" onClick={() => open('budget', { sc, cat: 'total' })}>
        <span class="cat-line"><Money n={limit} class="mid" /><small>יצאו {shekel(d.spent)}</small></span><Bar part={d.spent / limit} over={d.spent > limit} />
      </button> : <><p class="empty">כמה אתם רוצים להוציא בחודש, כולל הכול? אחרי שתקבעו, המסך הראשי יראה כמה נשאר לכל יום.</p>
        <button class="primary" onClick={() => open('budget', { sc, cat: 'total' })}>לקבוע תקרה</button></>}
      {catLimits.length > 0 && <ul class="cats">{catLimits.map((b) => <CatRow key={b.id} k={b.category} v={d.byCat[b.category] ?? 0} limit={b.amount} onClick={() => open('budget', { sc, cat: b.category })} />)}</ul>}
      {limit > 0 && allocated > limit && <p class="tip">התקרות לפי קטגוריה מסתכמות ב־{shekel(allocated)}, יותר מהתקרה הכללית.</p>}
      <button class="link" onClick={() => open('budget', { sc })}>להוסיף תקרה לקטגוריה</button>
    </section>
    <section>
      <h2>יעדים</h2>
      {goals.map((g, i) => <Goal key={g.id} g={g} color={GOAL_COLORS[i % GOAL_COLORS.length]} />)}
      {!goals.length && <p class="empty">חופשה, רכב, הון עצמי לדירה. תנו ליעד סכום ותאריך, ותראו כמה לשים בצד בכל חודש.</p>}
      <button class="link" onClick={() => open('goal', { owner })}>להוסיף יעד</button>
    </section>
  </>
}
function monthsLeft(date) {
  const a = new Date(), b = S.parse(date)
  return Math.max(0, (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth())
}
const GOAL_COLORS = ['#ffcb3d', '#8fe3ee', '#ffb0d0', '#a9efcb', '#c9b8ff']
function Goal({ g, color }) {
  const saved = S.goalSaved(g.id), left = g.target - saved, n = g.target_date ? monthsLeft(g.target_date) : 0
  return <article class="goal" style={{ '--g': color }}>
    <header><h3>{g.name}</h3><button class="icon-btn" aria-label={'עריכת ' + g.name} onClick={() => open('goal', { g })}><Pencil size={17} strokeWidth={1.6} /></button></header>
    <p class="cat-line"><Money n={saved} class="mid" /><small>מתוך {shekel(g.target)}</small></p>
    <Bar part={saved / g.target} />
    <footer><small>{left <= 0 ? 'הגעתם ליעד' : g.target_date ? (n ? `${shekel(Math.ceil(left / n))} בחודש עד ${S.parse(g.target_date).toLocaleDateString('he-IL', { month: 'long', year: 'numeric' })}` : `התאריך הגיע, חסרים ${shekel(left)}`) : `חסרים ${shekel(left)}`}</small>
      <button class="soft" onClick={() => open('entry', { g })}>לעדכן חיסכון</button></footer>
  </article>
}

/* ============ guide ============ */
function Guide() {
  const typical = S.typicalMonth.value, days = S.trackedDays.value, limit = S.limitFor('shared')
  const cushion = S.goals.value.find((g) => g.kind === 'emergency' && !g.owner_id)
  const saved = cushion ? S.goalSaved(cushion.id) : 0
  const basis = typical ?? limit
  const need = basis ? Math.ceil((basis * 3) / 1000) * 1000 : 0
  const debts = !!S.household.value?.debts_clear
  const steps = [
    { t: 'להכיר את ההוצאות', done: days >= 14 || typical != null, body: <><p>רשמו כל הוצאה במשך שבועיים לפחות, בלי לשפוט. עד עכשיו רשמתם ב־{days} ימים שונים בחודש האחרון.</p><Bar part={days / 14} /></>, act: ['להוסיף תנועה', () => open('tx')] },
    { t: 'לקבוע תקרה חודשית', done: limit > 0, body: <p>{typical ? `בחודש רגיל אתם מוציאים בערך ${shekel(typical)}. תקרה נמוכה ב־5% היא התחלה שקל לעמוד בה.` : 'בחרו סכום שנראה לכם סביר. אפשר לתקן אותו אחרי החודש הראשון.'}</p>, act: ['לקבוע תקרה', () => open('budget', { sc: 'shared', cat: 'total', suggest: typical ? Math.round((typical * 0.95) / 100) * 100 : 0 })] },
    { t: 'לסגור חובות יקרים', done: debts, body: <p>מינוס, הלוואות ואשראי מתגלגל בדרך כלל עולים יותר ממה שהשקעה סולידית מכניסה. קודם סוגרים את החוב עם הריבית הגבוהה ביותר, ובמקביל שומרים סכום קטן לתקלות.</p>, act: ['אין לנו חובות יקרים', () => S.setDebtsClear(true)], undo: debts && (() => S.setDebtsClear(false)) },
    { t: 'לבנות כרית ביטחון', done: cushion && saved >= cushion.target, body: <>{cushion ? <><p>חסכתם {shekel(saved)} מתוך {shekel(cushion.target)}.</p><Bar part={saved / cushion.target} /></> : <p>הוצאות של שלושה חודשים, בכסף שאפשר למשוך מיד. {need ? `אצלכם זה בערך ${shekel(need)}.` : 'אחרי שתרשמו הוצאות נחשב לכם את הסכום.'}</p>}</>, act: cushion ? ['לעדכן חיסכון', () => open('entry', { g: cushion })] : ['לפתוח יעד', () => open('goal', { owner: null, kind: 'emergency', name: 'כרית ביטחון', target: need })] },
    { t: 'להשקיע לטווח ארוך', done: false, body: <p>כשיש כרית ואין חובות יקרים, אפשר לתת לכסף זמן לעבוד. התחילו מהשיעור הראשון למטה, ואז שחקו עם המחשבון.</p>, act: ['לשיעור הראשון', () => open('lesson', { l: LESSONS[0] })] },
  ]
  const now = steps.findIndex((s) => !s.done)
  return <>
    <Head title="מדריך" />
    <section>
      <h2>הדרך שלכם</h2>
      <ol class="steps">{steps.map((s, i) => <li key={i} class={s.done ? 'done' : i === now ? 'now' : ''}>
        <span class="step-n">{s.done ? <Check size={16} strokeWidth={2.2} aria-label="הושלם" /> : i + 1}</span>
        <div><h3>{s.t}</h3>{i === now && <>{s.body}<button class="soft" onClick={s.act[1]}>{s.act[0]}</button></>}
          {s.undo && <button class="link small" onClick={s.undo}>יש לנו שוב חוב יקר</button>}</div></li>)}</ol>
    </section>
    <Calc />
    <section>
      <h2>שיעורים קצרים</h2>
      <ul class="lessons">{LESSONS.map((l) => { const [I, c] = LESSON_ART[l.id]; return <li key={l.id}><button onClick={() => open('lesson', { l })}><Disc c={c}><I size={21} strokeWidth={1.9} /></Disc><span class="txt"><b>{l.title}</b><small>{l.time}</small></span><ChevronLeft size={18} /></button></li> })}</ul>
      <p class="quiet">המדריך מסביר מושגים ולא ממליץ על השקעה מסוימת. לפני החלטה גדולה כדאי לשבת עם יועץ השקעות בעל רישיון.</p>
    </section>
  </>
}
const LESSON_ART = { when: [Clock, '#35c9dc'], idle: [PiggyBank, '#ff74ad'], study: [GraduationCap, '#1fbf7a'], gemel: [Landmark, '#ffcb3d'], index: [ChartLine, '#6f86ff'], fees: [Percent, '#ff8f2b'], scam: [ShieldAlert, '#ff7b74'] }
function Calc() {
  const [v, set] = useState({ start: 0, monthly: 1000, years: 15, rate: 5, fee: 0.5 })
  const [at, setAt] = useState(null)
  const pts = S.grow(v), end = pts.at(-1), low = S.grow({ ...v, rate: v.rate - 3 }).at(-1)
  const W = 340, H = 150, x = (y) => W - (y / v.years) * W, k = (n) => H - (n / Math.max(1, end.value, end.paid)) * (H - 8)
  const path = (f) => pts.map((p, i) => `${i ? 'L' : 'M'}${x(p.y).toFixed(1)} ${k(p[f]).toFixed(1)}`).join('')
  const sel = pts[Math.min(at ?? v.years, v.years)]
  const R = ({ f, label, min, max, step, fmt }) => <label class="range"><span>{label}<b>{fmt(v[f])}</b></span>
    <input type="range" min={min} max={max} step={step} value={v[f]} onInput={(e) => { set({ ...v, [f]: +e.currentTarget.value }); setAt(null) }} /></label>
  const scrub = (e) => { const b = e.currentTarget.getBoundingClientRect(); setAt(Math.max(0, Math.min(v.years, Math.round(((b.right - e.clientX) / b.width) * v.years)))) }
  return <section>
    <h2>מה עושה הזמן לכסף</h2>
    <div class="calc-out"><p><span>אחרי {sel.y === 1 ? 'שנה' : `${sel.y} שנים`}</span><Money n={sel.value} class="mid good" /></p><p><span>מזה הפקדתם</span><Money n={sel.paid} class="mid" /></p></div>
    <svg class="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`אחרי ${v.years} שנים: ${shekel(end.value)}, מתוכם ${shekel(end.paid)} הפקדות`} onPointerMove={scrub} onPointerDown={scrub} onPointerLeave={() => setAt(null)}>
      <path class="c-area" d={`${path('value')}L0 ${H}L${W} ${H}Z`} /><path class="c-paid" d={path('paid')} /><path class="c-val" d={path('value')} />
      <line class="c-cur" x1={x(sel.y)} x2={x(sel.y)} y1="0" y2={H} /><circle class="c-dot" cx={x(sel.y)} cy={k(sel.value)} r="4.5" />
    </svg>
    <div class="c-axis"><span>היום</span><span>בעוד {v.years} שנים</span></div>
    {R({ f: 'monthly', label: 'הפקדה בחודש', min: 0, max: 10000, step: 100, fmt: (n) => shekel(n) })}
    {R({ f: 'start', label: 'סכום התחלתי', min: 0, max: 300000, step: 5000, fmt: (n) => shekel(n) })}
    {R({ f: 'years', label: 'כמה זמן', min: 1, max: 35, step: 1, fmt: (n) => (n === 1 ? 'שנה' : `${n} שנים`) })}
    {R({ f: 'rate', label: 'תשואה שנתית משוערת', min: 0, max: 9, step: 0.5, fmt: (n) => n + '%' })}
    {R({ f: 'fee', label: 'דמי ניהול', min: 0, max: 2, step: 0.1, fmt: (n) => n + '%' })}
    <p class="quiet">זו הנחה, לא הבטחה. אם התשואה תהיה נמוכה ב־3 נקודות, יהיו בסוף {shekel(low.value)}. החישוב לפני מס ולפני אינפלציה.</p>
  </section>
}

/* ============ sheets ============ */
function TxSheet({ t }) {
  const [kind, setKind] = useState(t?.kind ?? 'expense')
  const [raw, setRaw] = useState(t ? String(t.amount) : '')
  const [cat, setCat] = useState(t?.category ?? null)
  const [priv, setPriv] = useState(t ? t.is_private : scope.value === 'mine')
  const [date, setDate] = useState(t?.occurred_on ?? S.iso())
  const [note, setNote] = useState(t?.note ?? '')
  const [busy, setBusy] = useState(false), [sure, setSure] = useState(false)
  const amount = digits(raw), mine = !t || t.user_id === S.uid.value
  const press = (k) => setRaw((r) => {
    if (k === 'del') return r.slice(0, -1)
    if (k === '.') return r.includes('.') ? r : (r || '0') + '.'
    const n = r === '0' ? k : r + k
    return /^\d{0,7}(\.\d{0,2})?$/.test(n) ? n : r
  })
  useEffect(() => {
    const f = (e) => {
      if (/^(INPUT|TEXTAREA)$/.test(e.target.tagName) || e.metaKey || e.ctrlKey) return
      if (/^\d$/.test(e.key) || e.key === '.') press(e.key)
      if (e.key === 'Backspace') press('del')
    }
    addEventListener('keydown', f); return () => removeEventListener('keydown', f)
  }, [])
  // hold to keep deleting; a plain tap removes one digit
  const hold = useRef()
  const stop = () => { clearTimeout(hold.current); hold.current = null }
  useEffect(() => stop, [])
  const erase = {
    onPointerDown: () => { press('del'); stop(); const again = (ms) => (hold.current = setTimeout(() => { press('del'); again(70) }, ms)); again(450) },
    onPointerUp: stop, onPointerLeave: stop, onPointerCancel: stop,
    onClick: (e) => { if (e.detail === 0) press('del') },
    onContextMenu: (e) => e.preventDefault(),
  }
  const y = new Date(); y.setDate(y.getDate() - 1); const yest = S.iso(y)
  const [ip, dp] = raw.split('.')
  const save = async () => {
    const v = { kind, amount, category: cat, is_private: priv, occurred_on: date, note: note.trim() }
    setBusy(true)
    if (!t) { close(); if (await S.addTx(v)) { navigator.vibrate?.(12) } return }
    if (await S.editTx(t.id, v)) { close(); S.say('התנועה עודכנה') } else setBusy(false)
  }
  const del = async () => { if (!sure) return setSure(true); setBusy(true); if (await S.removeTx(t)) { close(); S.say('התנועה נמחקה') } else setBusy(false) }
  return <Sheet title={t ? 'עריכת תנועה' : 'תנועה חדשה'} onClose={close} entry>
    <div class="tx-opts">
      <Seg label="סוג" value={kind} onChange={(k) => { setKind(k); setCat(null) }} options={[['expense', 'הוצאה'], ['income', 'הכנסה']]} />
      {mine && <Seg label="למי זה שייך" value={priv ? 'mine' : 'shared'} onChange={(v) => setPriv(v === 'mine')} options={[['shared', 'שלנו'], ['mine', 'רק שלי']]} />}
    </div>
    <div class="amount-row">
      <p class={'amount' + (raw ? '' : ' zero') + (raw.length > 8 ? ' xlong' : raw.length > 6 ? ' long' : '')} dir="ltr" aria-live="polite"><span class="cur">₪</span>{raw ? Number(ip || 0).toLocaleString('en-US') : '0'}{dp != null && '.' + dp}</p>
      {raw && <button class="erase" aria-label="מחיקת ספרה אחרונה" {...erase}><Delete size={26} strokeWidth={1.7} /></button>}
    </div>
    <div class="cat-grid" role="group" aria-label="קטגוריה">{CATS[kind].map(([k, name]) =>
      <button key={k} style={{ '--c': catColor(k) }} aria-pressed={cat === k} onClick={() => setCat(k)}><CatIcon k={k} size={22} /><span>{name}</span></button>)}</div>
    <div class="when">
      <button class="pill" aria-pressed={date === S.iso()} onClick={() => setDate(S.iso())}>היום</button>
      <button class="pill" aria-pressed={date === yest} onClick={() => setDate(yest)}>אתמול</button>
      <label class={'pill date' + (date !== S.iso() && date !== yest ? ' on' : '')}><span>{date !== S.iso() && date !== yest ? S.parse(date).toLocaleDateString('he-IL', { day: 'numeric', month: 'short' }) : 'תאריך'}</span>
        <input type="date" value={date} max={S.iso()} aria-label="תאריך" onClick={(e) => { try { e.currentTarget.showPicker() } catch {} }} onChange={(e) => e.currentTarget.value && setDate(e.currentTarget.value)} /></label>
      <input class="note" placeholder="הערה" aria-label="הערה" maxLength={200} value={note} onInput={(e) => setNote(e.currentTarget.value)} />
    </div>
    <div class="pad" dir="ltr">{['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'del'].map((k) =>
      <button key={k} {...(k === 'del' ? erase : { onClick: () => press(k) })} aria-label={k === 'del' ? 'מחיקת ספרה' : k === '.' ? 'נקודה' : k}>{k === 'del' ? <Delete size={24} strokeWidth={1.5} /> : k}</button>)}</div>
    <div class="actions">
      {t && <button class={'danger' + (sure ? ' sure' : '')} disabled={busy} onClick={del}><Trash2 size={18} strokeWidth={1.6} />{sure ? 'ללחוץ שוב למחיקה' : 'מחיקה'}</button>}
      <button class="primary" disabled={!amount || !cat || busy} onClick={save}>{!amount ? 'כמה?' : !cat ? 'על מה?' : t ? 'שמירה' : 'הוספה'}</button>
    </div>
  </Sheet>
}
function BudgetSheet({ sc, cat: c0, suggest }) {
  const [cat, setCat] = useState(c0 ?? null)
  const cur = cat ? S.limitFor(sc, cat) : 0
  const [val, setVal] = useState(String(cur || suggest || ''))
  const [busy, setBusy] = useState(false)
  const last = cat ? (cat === 'total' ? S.monthData(sc, S.shiftMonth(S.thisMonth(), -1)).spent : S.monthData(sc, S.shiftMonth(S.thisMonth(), -1)).byCat[cat]) : 0
  const save = async (n) => { setBusy(true); if (await S.setBudget(S.ownerFor(sc), cat, n)) { close(); S.say(n ? 'התקרה נשמרה' : 'התקרה הוסרה') } else setBusy(false) }
  return <Sheet title={cat === 'total' ? 'תקרה לחודש' : cat ? `תקרה: ${catName(cat)}` : 'תקרה לקטגוריה'} onClose={close}>
    {!c0 && <div class="cat-grid" role="group" aria-label="קטגוריה">{CATS.expense.map(([k, name]) => <button key={k} style={{ '--c': catColor(k) }} aria-pressed={cat === k} onClick={() => { setCat(k); setVal(String(S.limitFor(sc, k) || '')) }}><CatIcon k={k} size={22} /><span>{name}</span></button>)}</div>}
    {cat && <form onSubmit={(e) => { e.preventDefault(); if (digits(val)) save(digits(val)) }}>
      <Field label="סכום לחודש, בשקלים" inputmode="decimal" dir="ltr" value={val} onInput={(e) => setVal(e.currentTarget.value)} hint={last ? `בחודש שעבר יצאו ${shekel(last)}` : null} />
      <div class="actions">{cur > 0 && <button type="button" class="danger" disabled={busy} onClick={() => save(0)}>להסיר תקרה</button>}<button class="primary" disabled={busy || !digits(val)}>שמירה</button></div>
    </form>}
  </Sheet>
}
function GoalSheet({ g, owner, kind = 'goal', name: n0 = '', target: t0 }) {
  const [name, setName] = useState(g?.name ?? n0), [target, setTarget] = useState(String(g?.target ?? (t0 || '')))
  const [date, setDate] = useState(g?.target_date ?? ''), [busy, setBusy] = useState(false), [sure, setSure] = useState(false)
  const save = async (e) => {
    e.preventDefault(); setBusy(true)
    const v = { name: name.trim(), target: digits(target), target_date: date || null }
    if (await S.saveGoal(g?.id, g ? v : { ...v, owner_id: owner, kind })) { close(); S.say('היעד נשמר') } else setBusy(false)
  }
  const del = async () => { if (!sure) return setSure(true); setBusy(true); if (await S.removeGoal(g.id)) { close(); S.say('היעד נמחק') } else setBusy(false) }
  return <Sheet title={g ? 'עריכת יעד' : 'יעד חדש'} onClose={close}><form onSubmit={save}>
    <Field label="למה חוסכים" value={name} maxLength={60} onInput={(e) => setName(e.currentTarget.value)} />
    <Field label="כמה צריך, בשקלים" inputmode="decimal" dir="ltr" value={target} onInput={(e) => setTarget(e.currentTarget.value)} />
    <Field label="עד מתי (לא חובה)" type="date" min={S.iso()} value={date} onInput={(e) => setDate(e.currentTarget.value)} />
    <div class="actions">{g && <button type="button" class={'danger' + (sure ? ' sure' : '')} disabled={busy} onClick={del}>{sure ? 'ללחוץ שוב למחיקה' : 'מחיקה'}</button>}<button class="primary" disabled={busy || !name.trim() || !digits(target)}>שמירה</button></div>
  </form></Sheet>
}
function EntrySheet({ g }) {
  const [dir, setDir] = useState('in'), [val, setVal] = useState(''), [busy, setBusy] = useState(false)
  const n = digits(val), saved = S.goalSaved(g.id), over = dir === 'out' && n > saved
  const hist = S.entries.value.filter((e) => e.goal_id === g.id).slice(0, 6)
  const save = async (e) => { e.preventDefault(); if (!n || over) return; setBusy(true); if (await S.addEntry(g.id, dir === 'in' ? n : -n)) { close(); S.say(dir === 'in' ? 'החיסכון עודכן' : 'המשיכה נרשמה') } else setBusy(false) }
  return <Sheet title={g.name} onClose={close}><form onSubmit={save}>
    <Seg label="פעולה" value={dir} onChange={setDir} options={[['in', 'הפקדה'], ['out', 'משיכה']]} />
    <Field label="סכום, בשקלים" inputmode="decimal" dir="ltr" value={val} onInput={(e) => setVal(e.currentTarget.value)} hint={over ? `ביעד יש רק ${shekel(saved)}` : 'זה רישום בלבד. את הכסף עצמו מעבירים בבנק.'} />
    <div class="actions"><button class="primary" disabled={busy || !n || over}>שמירה</button></div>
    {hist.length > 0 && <ul class="hist">{hist.map((e) => <li key={e.id}><span>{dayName(e.occurred_on)}{!g.owner_id && S.partner.value ? `, ${S.nameOf(e.user_id)}` : ''}</span><Money n={e.amount} exact sign={e.amount > 0} /></li>)}</ul>}
  </form></Sheet>
}
const LessonSheet = ({ l }) => <Sheet title={l.title} onClose={close} tall><div class="lesson">{l.body}
  {l.src && <footer><small>{CHECKED}. מקורות:</small>{l.src.map(([t, u]) => <a key={u} href={u} target="_blank" rel="noopener noreferrer">{t}</a>)}</footer>}
  <p class="quiet">הסבר כללי, לא ייעוץ השקעות אישי.</p></div></Sheet>

function SettingsSheet() {
  const [name, setName] = useState(S.me.value?.display_name ?? ''), [code, setCode] = useState(null), [pw, setPw] = useState(null), [msg, setMsg] = useState(''), [out, setOut] = useState(false)
  const link = code && `${location.origin}${location.pathname}#invite=${code}`
  const share = async () => {
    const text = 'פתחתי לנו אפליקציה לניהול הכסף. הקישור פותח לך חשבון:'
    try { if (navigator.share) return await navigator.share({ text, url: link }) } catch (e) { if (e.name === 'AbortError') return }
    try { await navigator.clipboard.writeText(`${text} ${link}`); S.say('הקישור הועתק') } catch { S.say('סמנו את הקישור והעתיקו אותו') }
  }
  const csv = () => {
    const q = (s) => { let v = String(s ?? ''); if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; return `"${v.replace(/"/g, '""')}"` }
    const rows = [['תאריך', 'סוג', 'קטגוריה', 'סכום', 'הערה', 'של מי', 'מי רשם'], ...S.allTx.value.map((t) => [t.occurred_on, t.kind === 'income' ? 'הכנסה' : 'הוצאה', catName(t.category), t.amount, t.note, t.is_private ? 'פרטי' : 'משותף', S.members.value.find((m) => m.user_id === t.user_id)?.display_name])]
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob(['\ufeff' + rows.map((r) => r.map(q).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }))
    a.download = `pruta-${S.iso()}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000)
  }
  const savePw = async (e) => { e.preventDefault(); const r = await S.changePassword(pw); if (r) setMsg(r); else { setPw(null); setMsg(''); S.say('הסיסמה הוחלפה') } }
  return <Sheet title="הגדרות" onClose={close} tall>
    <section><h3>הטלפון השני</h3>
      {S.partner.value ? <p>מחוברים יחד עם {S.partner.value.display_name}.</p> : !code ? <><p>צרו קישור אישי ושלחו אותו. הוא תקף לשבוע ועובד פעם אחת.</p><button class="primary" onClick={async () => setCode(await S.createInvite())}>ליצור קישור הזמנה</button></>
        : <><p class="code" dir="ltr">{link}</p><button class="primary" onClick={share}>לשלוח את הקישור</button></>}
    </section>
    <section><h3>השם שלי</h3><form class="inline" onSubmit={async (e) => { e.preventDefault(); if (name.trim() && (await S.rename(name.trim()))) S.say('השם נשמר') }}>
      <input aria-label="השם שלי" value={name} maxLength={40} onInput={(e) => setName(e.currentTarget.value)} /><button class="soft">שמירה</button></form></section>
    <section><h3>פרטיות</h3><p>מה שסימנתם ״רק שלי״ לא מגיע לטלפון השני: לא התנועות, לא התקרות ולא היעדים. מי שמנהל את חשבון Supabase של האפליקציה יכול טכנית לראות את כל הנתונים.</p></section>
    <section><h3>גיבוי</h3><p>קובץ עם כל התנועות שאתם רואים, נפתח באקסל.</p><button class="soft" onClick={csv}>להוריד קובץ</button></section>
    <section><h3>חשבון</h3>
      {pw === null ? <button class="link" onClick={() => setPw('')}>להחליף סיסמה</button> : <form onSubmit={savePw}><Field label="סיסמה חדשה" type="password" autocomplete="new-password" minLength={8} required dir="ltr" value={pw} onInput={(e) => setPw(e.currentTarget.value)} />{msg && <p class="err" role="alert">{msg}</p>}<button class="soft">להחליף סיסמה</button></form>}
      {S.pending.value.length > 0 && out && <p class="err">יש תנועות שעוד לא סונכרנו. הן יחכו בטלפון הזה עד הכניסה הבאה.</p>}
      <button class="danger" onClick={() => { if (S.pending.value.length && !out) return setOut(true); close(); S.signOut() }}>יציאה מהחשבון</button>
    </section>
  </Sheet>
}
const SHEETS = { tx: TxSheet, budget: BudgetSheet, goal: GoalSheet, entry: EntrySheet, lesson: LessonSheet, settings: SettingsSheet }

/* ============ shell ============ */
const TABS = [['home', 'בית', House, Home], ['list', 'תנועות', List, Transactions], ['plan', 'תוכנית', Target, Plan], ['guide', 'מדריך', BookOpen, Guide]]
function App() {
  if (S.session.value === undefined) return <div class="splash" aria-label="טוען" />
  if (!S.session.value) return <><Auth /><Toast /></>
  if (!S.ready.value) return <div class="splash">{S.loadError.value && <><p>הנתונים לא נטענו. בדקו את החיבור לרשת.</p><button class="primary" onClick={S.load}>לנסות שוב</button></>}</div>
  if (!S.me.value) return <div class="splash"><p>החשבון הזה לא מחובר לתקציב.</p><button class="primary" onClick={S.signOut}>יציאה</button></div>
  const Page = TABS.find((t) => t[0] === tab.value)[3]
  const Sh = sheet.value && SHEETS[sheet.value.type]
  const Tab = ([k, name, I]) => <button key={k} aria-current={tab.value === k ? 'page' : undefined} onClick={() => go(k)}><I size={22} strokeWidth={1.6} /><span>{name}</span></button>
  return <>
    {(!S.online.value || S.loadError.value) && <p class="offline"><CloudOff size={16} /> אין חיבור. מוצגים הנתונים האחרונים</p>}
    <main class="page"><Page key={tab.value} /></main>
    <nav class="tabs" aria-label="ניווט"><div>
      {TABS.slice(0, 2).map(Tab)}
      <button class="add" onClick={() => open('tx')} aria-label="תנועה חדשה"><Plus size={28} strokeWidth={1.8} /></button>
      {TABS.slice(2).map(Tab)}
    </div></nav>
    {Sh && <Sh key={sheet.value.key} {...sheet.value} />}
    <Toast />
  </>
}
const Toast = () => <div class="toast-wrap" role="status">{S.toast.value && <p class="toast">{S.toast.value.text}</p>}</div>

/* keep sheets above the on-screen keyboard */
const vv = window.visualViewport
if (vv) {
  const fit = () => {
    const kb = Math.max(0, Math.round(innerHeight - vv.height - vv.offsetTop)), root = document.documentElement
    root.classList.toggle('kb', innerHeight - vv.height > 140)
    root.style.setProperty('--kb', kb + 'px')
    root.style.setProperty('--vh', Math.round(vv.height) + 'px')
  }
  vv.addEventListener('resize', fit); vv.addEventListener('scroll', fit); fit()
}

/* an app opened from the home screen stays alive for days: pick up a new version when it is reopened */
const checkVersion = async () => {
  if (document.hidden || sheet.value || location.protocol !== 'https:') return
  try { const v = (await (await fetch('./version.json', { cache: 'no-store' })).json()).v; if (v !== __VERSION__ && !sheet.value && sessionStorage.getItem('v') !== v) { sessionStorage.setItem('v', v); location.reload() } } catch {}
}
document.addEventListener('visibilitychange', checkVersion)
checkVersion()

render(<><App /><Intro /></>, document.getElementById('app'))
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('./sw.js')
