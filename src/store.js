import { signal, computed } from '@preact/signals'
import { createClient } from '@supabase/supabase-js'

const URL_ = 'https://genamzxnlfiynfcnhicz.supabase.co'
const KEY = 'sb_publishable_hwJSTw2d9-YnMqfEue0exA_y1mxk4kC' // publishable by design; access is enforced by row-level security
export const sb = createClient(URL_, KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } })

/* ---------- dates ---------- */
const p2 = (n) => String(n).padStart(2, '0')
export const iso = (d = new Date()) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`
export const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d || 1) }
export const monthOf = (s) => s.slice(0, 7)
export const thisMonth = () => iso().slice(0, 7)
export const shiftMonth = (m, by) => { const d = parse(m + '-01'); d.setMonth(d.getMonth() + by); return iso(d).slice(0, 7) }
export const daysIn = (m) => { const [y, mo] = m.split('-').map(Number); return new Date(y, mo, 0).getDate() }

/* ---------- state ---------- */
export const session = signal(undefined) // undefined: checking, null: signed out
export const ready = signal(false)
export const loadError = signal(false)
export const online = signal(navigator.onLine)
export const household = signal(null)
export const members = signal([])
export const tx = signal([])
export const budgets = signal([])
export const goals = signal([])
export const entries = signal([])
export const toast = signal(null)
export const pending = signal([]) // transactions typed while offline

export const uid = computed(() => session.value?.user?.id)
export const me = computed(() => members.value.find((m) => m.user_id === uid.value))
export const partner = computed(() => members.value.find((m) => m.user_id !== uid.value))
export const nameOf = (id) => (id === uid.value ? 'אני' : members.value.find((m) => m.user_id === id)?.display_name ?? '')
export const allTx = computed(() => {
  const have = new Set(tx.value.map((t) => t.id))
  return [...pending.value.filter((t) => !have.has(t.id)), ...tx.value]
    .sort((a, b) => (a.occurred_on < b.occurred_on ? 1 : a.occurred_on > b.occurred_on ? -1 : a.created_at < b.created_at ? 1 : -1))
})

let toastTimer
export function say(text, action) {
  clearTimeout(toastTimer)
  toast.value = { text, action }
  toastTimer = setTimeout(() => (toast.value = null), action ? 6000 : 3200)
}

/* ---------- local storage (best effort) ---------- */
const ls = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)) } catch { return null } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)) } catch {} },
  del(k) { try { localStorage.removeItem(k) } catch {} },
}
const cacheKey = () => 'pruta-cache-' + uid.value
const boxKey = () => 'pruta-outbox-' + uid.value

/* ---------- loading ---------- */
async function pages(build) {
  const out = []
  for (let from = 0; ; from += 1000) {
    const { data, error } = await build().range(from, from + 999)
    if (error) throw error
    out.push(...data)
    if (data.length < 1000) return out
  }
}
const num = (rows, ...keys) => rows.map((r) => { const o = { ...r }; for (const k of keys) o[k] = Number(o[k]); return o })

let loading = null, again = false
export function load() {
  if (loading) { again = true; return loading }
  loading = doLoad().finally(() => { loading = null; if (again) { again = false; load() } })
  return loading
}
async function doLoad() {
  const who = uid.value
  if (!who) return
  try {
    const one = async (q) => { const { data, error } = await q; if (error) throw error; return data }
    const [h, m, t, b, g, e] = await Promise.all([
      one(sb.from('households').select('*')),
      one(sb.from('members').select('*').order('created_at')),
      pages(() => sb.from('transactions').select('*').order('occurred_on', { ascending: false }).order('id')),
      one(sb.from('budgets').select('*')),
      one(sb.from('goals').select('*').order('created_at')),
      pages(() => sb.from('goal_entries').select('*').order('created_at', { ascending: false }).order('id')),
    ])
    if (uid.value !== who) return
    const fresh = num(t, 'amount')
    if (ready.value && !loadError.value) {
      const have = new Set(tx.value.map((x) => x.id))
      const news = fresh.filter((x) => !have.has(x.id) && x.user_id !== who)
      if (news.length === 1) onPartnerAdd?.(news[0])
      else if (news.length > 1) say(`נוספו ${news.length} תנועות מהטלפון השני`)
    }
    household.value = h[0] ?? null
    members.value = m
    tx.value = fresh
    budgets.value = num(b, 'amount')
    goals.value = num(g, 'target')
    entries.value = num(e, 'amount')
    ready.value = true
    loadError.value = false
    ls.set(cacheKey(), { h: household.value, m, t: tx.value, b: budgets.value, g: goals.value, e: entries.value })
    flush()
  } catch (err) {
    console.error(err)
    loadError.value = true
  }
}
let onPartnerAdd = null
export const setPartnerAdd = (f) => (onPartnerAdd = f)

function fromCache() {
  const c = ls.get(cacheKey())
  pending.value = ls.get(boxKey()) ?? []
  if (!c) return
  household.value = c.h; members.value = c.m; tx.value = c.t; budgets.value = c.b; goals.value = c.g; entries.value = c.e
  ready.value = true
}

/* ---------- live sync ---------- */
let channel, debounce, live = false
function subscribe() {
  if (channel) sb.removeChannel(channel)
  const bump = () => { clearTimeout(debounce); debounce = setTimeout(load, 250) }
  channel = sb.channel('household')
  for (const table of ['transactions', 'budgets', 'goals', 'goal_entries', 'members', 'households'])
    channel.on('postgres_changes', { event: '*', schema: 'public', table }, bump)
  channel.subscribe((s) => { live = s === 'SUBSCRIBED'; if (live) bump() })
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && uid.value) load() })
addEventListener('online', () => { online.value = true; if (uid.value) load() })
addEventListener('offline', () => (online.value = false))
setInterval(() => { if (!document.hidden && uid.value && !live && navigator.onLine) load() }, 30000)

let current
sb.auth.onAuthStateChange((_e, s) => {
  // Deferred: supabase calls made inside this callback can deadlock.
  setTimeout(() => {
    session.value = s
    const id = s?.user?.id
    if (id === current) return
    current = id
    if (!id) { reset(); return }
    fromCache(); load(); subscribe()
  }, 0)
})
function reset() {
  if (channel) sb.removeChannel(channel)
  channel = null; live = false; ready.value = false; loadError.value = false
  household.value = null
  for (const s of [members, tx, budgets, goals, entries, pending]) s.value = []
}

/* ---------- writes ---------- */
const uuid = () => crypto.randomUUID()
const isNetwork = (error, status) => status === 0 || !navigator.onLine || /fetch|network|load failed/i.test(error?.message ?? '')
const fail = () => { say(online.value ? 'השמירה נכשלה. בדקו את החיבור ונסו שוב' : 'אין חיבור לרשת. נסו שוב כשתתחברו'); return false }

function park(row) {
  pending.value = [row, ...pending.value.filter((p) => p.id !== row.id)]
  ls.set(boxKey(), pending.value)
}
function unpark(id) {
  pending.value = pending.value.filter((p) => p.id !== id)
  ls.set(boxKey(), pending.value)
}
const bare = ({ _pending, created_at, ...r }) => r

export async function addTx(v) {
  const row = { id: uuid(), household_id: household.value.id, user_id: uid.value, created_at: new Date().toISOString(), ...v }
  tx.value = [row, ...tx.value]
  const { error, status } = await sb.from('transactions').insert(bare(row))
  if (!error || error.code === '23505') return true
  tx.value = tx.value.filter((t) => t.id !== row.id)
  if (isNetwork(error, status)) { park({ ...row, _pending: true }); say('נשמר בטלפון. יסתנכרן כשיחזור החיבור'); return true }
  return fail()
}
let flushing = false
async function flush() {
  if (flushing || !pending.value.length) return
  flushing = true
  let sent = 0
  for (const row of [...pending.value]) {
    const { error, status } = await sb.from('transactions').insert(bare(row))
    if (!error || error.code === '23505') { unpark(row.id); tx.value = [{ ...row, _pending: undefined }, ...tx.value]; sent++ }
    else if (isNetwork(error, status)) break
    else { console.error(error); break }
  }
  flushing = false
  if (sent) say(sent === 1 ? 'תנועה אחת סונכרנה' : `${sent} תנועות סונכרנו`)
}
export async function editTx(id, v) {
  if (pending.value.some((p) => p.id === id)) { park({ ...pending.value.find((p) => p.id === id), ...v }); return true }
  const before = tx.value
  tx.value = before.map((t) => (t.id === id ? { ...t, ...v } : t))
  const { data, error } = await sb.from('transactions').update(v).eq('id', id).select('id')
  if (error || !data.length) { tx.value = before; return fail() }
  return true
}
export async function removeTx(t) {
  if (t._pending) { unpark(t.id); return true }
  const before = tx.value
  tx.value = before.filter((x) => x.id !== t.id)
  const { error } = await sb.from('transactions').delete().eq('id', t.id)
  if (error) { tx.value = before; return fail() }
  return true
}
export async function setBudget(owner, category, amount) {
  const cur = budgets.value.find((b) => b.owner_id === owner && b.category === category)
  let r
  if (!amount) { if (!cur) return true; r = await sb.from('budgets').delete().eq('id', cur.id) }
  else if (cur) r = await sb.from('budgets').update({ amount }).eq('id', cur.id)
  else r = await sb.from('budgets').insert({ household_id: household.value.id, owner_id: owner, category, amount })
  if (r.error) return fail()
  await load()
  return true
}
export async function saveGoal(id, v) {
  const r = id
    ? await sb.from('goals').update({ name: v.name, target: v.target, target_date: v.target_date }).eq('id', id)
    : await sb.from('goals').insert({ household_id: household.value.id, ...v })
  if (r.error) return fail()
  await load()
  return true
}
export async function removeGoal(id) {
  const { error } = await sb.from('goals').delete().eq('id', id)
  if (error) return fail()
  await load()
  return true
}
export async function addEntry(goal_id, amount) {
  const { error } = await sb.from('goal_entries').insert({ goal_id, amount, occurred_on: iso(), user_id: uid.value })
  if (error) return fail()
  await load()
  return true
}
export async function setDebtsClear(v) {
  const { error } = await sb.from('households').update({ debts_clear: v }).eq('id', household.value.id)
  if (error) return fail()
  await load()
  return true
}
export async function rename(display_name) {
  const { error } = await sb.from('members').update({ display_name }).eq('user_id', uid.value)
  if (error) return fail()
  await load()
  return true
}
export async function createInvite() {
  const { data, error } = await sb.rpc('create_invite')
  if (error) { fail(); return null }
  return data
}
export async function changePassword(password) {
  const { error } = await sb.auth.updateUser({ password })
  return error ? (error.code === 'same_password' ? 'זו הסיסמה הנוכחית. בחרו סיסמה אחרת' : 'הסיסמה לא הוחלפה. בחרו לפחות 8 תווים ונסו שוב') : null
}
export async function signOut() {
  ls.del(cacheKey())
  await sb.auth.signOut({ scope: 'local' })
}
export async function signIn(email, password) {
  const { error, } = await sb.auth.signInWithPassword({ email: email.trim(), password })
  if (!error) return null
  return error.code === 'invalid_credentials' ? 'המייל או הסיסמה לא נכונים' : 'הכניסה נכשלה. בדקו את החיבור ונסו שוב'
}
const joinErrors = {
  bad_invite: 'קוד ההזמנה לא תקף. בקשו קוד חדש',
  bad_email: 'כתובת המייל לא תקינה',
  bad_password: 'הסיסמה חלשה מדי. בחרו לפחות 8 תווים',
  bad_name: 'חסר שם',
  email_exists: 'כבר יש חשבון עם המייל הזה. עברו למסך הכניסה',
}
export async function join(v) {
  let res
  try {
    res = await fetch(URL_ + '/functions/v1/register', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: KEY }, body: JSON.stringify(v) })
  } catch { return 'אין חיבור לשרת. נסו שוב' }
  if (!res.ok) { const j = await res.json().catch(() => ({})); return joinErrors[j.error] ?? 'ההרשמה נכשלה. נסו שוב בעוד רגע' }
  return signIn(v.email, v.password)
}

/* ---------- calculations ---------- */
export const inScope = (t, scope) => (scope === 'mine' ? t.is_private : !t.is_private)
export const ownerFor = (scope) => (scope === 'mine' ? uid.value : null)
export const sum = (a) => a.reduce((s, t) => s + t.amount, 0)
export function monthData(scope, m) {
  const list = allTx.value.filter((t) => inScope(t, scope) && monthOf(t.occurred_on) === m)
  const out = list.filter((t) => t.kind === 'expense')
  const spent = sum(out)
  const byDay = {}, byCat = {}, dayCats = {}
  for (const t of out) {
    const d = +t.occurred_on.slice(8)
    byDay[d] = (byDay[d] ?? 0) + t.amount
    dayCats[d] ??= {}
    dayCats[d][t.category] = (dayCats[d][t.category] ?? 0) + t.amount
    byCat[t.category] = (byCat[t.category] ?? 0) + t.amount
  }
  return { list, spent, income: sum(list.filter((t) => t.kind === 'income')), byDay, byCat, dayCats }
}
export const limitFor = (scope, cat = 'total') => budgets.value.find((b) => b.owner_id === ownerFor(scope) && b.category === cat)?.amount ?? 0
export const goalSaved = (id) => sum(entries.value.filter((e) => e.goal_id === id))

/** Typical monthly shared spending: average of up to 3 full months, or null when there is not enough data. */
export const typicalMonth = computed(() => {
  const shared = allTx.value.filter((t) => !t.is_private && t.kind === 'expense')
  if (!shared.length) return null
  const first = shared[shared.length - 1].occurred_on
  const vals = []
  for (let i = 1; i <= 3; i++) {
    const m = shiftMonth(thisMonth(), -i)
    if (first <= m + '-07') vals.push(sum(shared.filter((t) => monthOf(t.occurred_on) === m)))
  }
  const good = vals.filter((v) => v > 0)
  return good.length ? good.reduce((a, b) => a + b, 0) / good.length : null
})
export const trackedDays = computed(() => {
  const d = new Date(); d.setDate(d.getDate() - 29)
  const from = iso(d)
  return new Set(allTx.value.filter((t) => !t.is_private && t.occurred_on >= from).map((t) => t.occurred_on)).size
})
export function grow({ start, monthly, years, rate, fee }) {
  const r = Math.pow(1 + (rate - fee) / 100, 1 / 12) - 1
  const pts = [{ y: 0, value: start, paid: start }]
  let v = start
  for (let i = 1; i <= years * 12; i++) {
    v = v * (1 + r) + monthly
    if (i % 12 === 0) pts.push({ y: i / 12, value: v, paid: start + monthly * i })
  }
  return pts
}
