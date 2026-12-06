import React, { useEffect, useRef, useState } from 'react'
import { LuLock, LuLogOut, LuPlus, LuTrash2, LuEye, LuEyeOff, LuArrowUp, LuArrowDown, LuUpload, LuDownload, LuSave, LuCircleCheck, LuTriangleAlert, LuInbox, LuBriefcase, LuHandshake, LuCalendarDays, LuUserCheck, LuUserX, LuUsers, LuExternalLink, LuSend, LuClipboardCheck, LuClipboardList } from 'react-icons/lu'
import { AdminInbox } from './AdminInbox'
import { StaffAccounts } from '../components/StaffAccounts'
import { Link, useRouter } from '../lib/router'
import { API_AVAILABLE, CAREERS_API, STAFF_API, csvToJobs, jobsToCsv, slugify, type EditableJob } from '../content/live-jobs'

const TOKEN_KEY = 'asec-careers-token'
const TYPES = ['Full-time', 'Part-time', 'Contract', 'Internship']
const blank = (): EditableJob => ({ slug: `job-${Date.now().toString(36)}`, title: '', department: '', location: '', type: 'Full-time', summary: '', responsibilities: [], requirements: [], show: true })
const getToken = () => { try { return sessionStorage.getItem(TOKEN_KEY) || '' } catch { return '' } }
const LAST_KEY = 'asec-careers-last-save'
const lastSave = (): { savedAt: number; jobs: EditableJob[] } | null => {
  try { const v = JSON.parse(localStorage.getItem(LAST_KEY) || 'null'); return v && Array.isArray(v.jobs) && Date.now() - v.savedAt < 10 * 60e3 ? v : null } catch { return null }
}
const setToken = (t: string) => { try { t ? sessionStorage.setItem(TOKEN_KEY, t) : sessionStorage.removeItem(TOKEN_KEY) } catch {} }
/** Who is signed in (name, username and areas), saved at sign-in. */
export interface Me { name: string; username: string; roles: string[] }
const ME_KEY = 'asec-staff-me'
const getMe = (): Me => { try { const v = JSON.parse(sessionStorage.getItem(ME_KEY) || 'null'); if (v && Array.isArray(v.roles)) return v } catch {} return { name: 'Staff', username: '', roles: [] } }
const setMe = (m: Me | null) => { try { m ? sessionStorage.setItem(ME_KEY, JSON.stringify(m)) : sessionStorage.removeItem(ME_KEY) } catch {} }
const canDo = (m: Me, area: string) => m.roles.includes('admin') || m.roles.includes(area)
const ROLE_LABEL: Record<string, string> = { admin: 'Administrator', careers: 'Recruitment', business: 'Business inquiries', manager: 'Hiring manager' }
/** A hiring manager: opens only the CVs HR sends them (an explicit role; administrators are not managers by default). */
const isManager = (m: Me) => m.roles.includes('manager')
/** Signs out everywhere (careers and business). */
const signOutAll = () => { setToken(''); setBiz(''); setMe(null) }
/** Personal accounts can change their own password. */
function PwField({ value, onChange, placeholder, auto }: { value: string; onChange: (v: string) => void; placeholder: string; auto: string }) {
  const [show, setShow] = useState(false)
  return (
    <span className="ca-pwf">
      <input type={show ? 'text' : 'password'} placeholder={placeholder} autoComplete={auto} value={value} onChange={(e) => onChange(e.target.value)} />
      <button type="button" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'} title={show ? 'Hide password' : 'Show password'}>{show ? <LuEyeOff /> : <LuEye />}</button>
    </span>
  )
}
function MyPassword({ me, token }: { me: Me; token: string }) {
  const [cur, setCur] = useState(''); const [pw, setPw] = useState(''); const [pw2, setPw2] = useState('')
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null); const [busy, setBusy] = useState(false)
  if (!me.username || ['hr', 'business', 'admin', 'demo'].includes(me.username)) return null
  const save = async (e: React.FormEvent) => {
    e.preventDefault(); setMsg(null)
    if (!cur) { setMsg({ ok: false, text: 'Enter your current password.' }); return }
    if (pw.length < 10) { setMsg({ ok: false, text: 'The new password needs at least 10 characters.' }); return }
    if (pw !== pw2) { setMsg({ ok: false, text: 'The two new passwords do not match.' }); return }
    setBusy(true)
    try {
      const r = await fetch(`${STAFF_API}?action=password`, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ current: cur, password: pw }) })
      const d = await r.json().catch(() => ({}))
      if (r.ok) { setCur(''); setPw(''); setPw2(''); setMsg({ ok: true, text: 'Password changed. Use the new one next time you sign in.' }) }
      else setMsg({ ok: false, text: d.error || 'Could not change the password.' })
    } catch { setMsg({ ok: false, text: 'Could not reach the server.' }) } finally { setBusy(false) }
  }
  const len = pw.length
  return (
    <details className="ca-mypw"><summary>Change my password</summary>
      <form onSubmit={save}>
        <PwField value={cur} onChange={setCur} placeholder="Current password" auto="current-password" />
        <PwField value={pw} onChange={setPw} placeholder="New password (10+ characters)" auto="new-password" />
        {len > 0 && <small className={len >= 10 ? 'ca-pw-ok' : 'ca-pw-warn'}>{len >= 10 ? '✓ Long enough' : `${10 - len} more character${10 - len === 1 ? '' : 's'} needed`}</small>}
        <PwField value={pw2} onChange={setPw2} placeholder="Confirm new password" auto="new-password" />
        {pw2.length > 0 && <small className={pw === pw2 ? 'ca-pw-ok' : 'ca-pw-warn'}>{pw === pw2 ? '✓ Passwords match' : 'Passwords do not match yet'}</small>}
        <button className="ca-btn" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save new password'}</button>
        {msg && <small role="status" className={msg.ok ? 'ca-pw-done' : 'ca-pw-err'}>{msg.text}</small>}
      </form>
    </details>
  )
}
function Who({ me }: { me: Me }) {
  return (
    <div className="ca-who"><i aria-hidden>{(me.name || '?').replace(/^Eng\.\s*/, '').charAt(0).toUpperCase()}</i>
      <div><b>{me.name}</b><small>{me.roles.map((r) => ROLE_LABEL[r] || r).join(' · ') || 'Staff'}</small></div></div>
  )
}

export default function CareersAdmin() {
  const [token, setTok] = useState('')
  const [demo, setDemo] = useState(false)
  useEffect(() => { setTok(getToken()) }, [])
  const signOut = () => { signOutAll(); setTok(''); setDemo(false) }
  return (
    <section className="ca">
      <div className="container">
        {token || demo ? <Workspace token={token} demo={demo} onSignOut={signOut} /> : <StaffLogin page="careers" onToken={(t) => setTok(t)} onDemo={() => setDemo(true)} />}
      </div>
    </section>
  )
}

function Workspace({ token, demo, onSignOut }: { token: string; demo: boolean; onSignOut: () => void }) {
  const [me] = useState<Me>(() => (demo ? { name: 'Demo', username: 'demo', roles: ['admin', 'manager'] } : getMe()))
  if (!canDo(me, 'careers') && isManager(me)) return <ManagerWorkspace me={me} token={token} demo={demo} onSignOut={onSignOut} />
  return <HrWorkspace me={me} token={token} demo={demo} onSignOut={onSignOut} />
}

function HrWorkspace({ me, token, demo, onSignOut }: { me: Me; token: string; demo: boolean; onSignOut: () => void }) {
  type Tab = 'jobs' | 'inbox' | 'sent' | 'interviews' | 'accepted' | 'rejected' | 'bin' | 'staff' | 'review' | 'reviewed'
  const [tab, setTab] = useState<Tab>(() => { try { const h = location.hash.slice(1) as Tab; return (['inbox', 'sent', 'interviews', 'accepted', 'rejected', 'bin', 'staff', 'review', 'reviewed'] as string[]).includes(h) ? h : 'jobs' } catch { return 'jobs' } })
  const [unread, setUnread] = useState(0)
  const [toReview, setToReview] = useState(0)
  const noop = () => {}
  const T = (k: Tab, icon: React.ReactNode, label: string, badge = 0) => (
    <button type="button" role="tab" aria-selected={tab === k} className={tab === k ? 'is-on' : ''} onClick={() => setTab(k)}>{icon} {label}{badge > 0 && <span className="ca-tabs__n">{badge}</span>}</button>
  )
  const Head = ({ title, text }: { title: string; text: string }) => (
    <div className="ca-ed__head" style={{ marginBottom: 18 }}>
      <div><h1>{title}{demo && <span className="ca-tag">Demo</span>}</h1><p>{text}</p></div>
    </div>
  )
  const common = { token, demo, onSignOut }
  return (
    <>
      <div className="ca-ws">
      <nav className="ca-tabs" role="tablist" aria-label="Careers admin sections" aria-orientation="vertical">
        <Who me={me} />
        <span className="ca-tabs__group">Jobs</span>
        {T('jobs', <LuBriefcase aria-hidden />, 'Job openings')}
        <span className="ca-tabs__group">Applicants</span>
        {T('inbox', <LuInbox aria-hidden />, 'Inbox', unread)}
        {T('sent', <LuSend aria-hidden />, 'Sent to manager')}
        {T('interviews', <LuCalendarDays aria-hidden />, 'Interviews')}
        {T('accepted', <LuUserCheck aria-hidden />, 'Accepted')}
        {T('rejected', <LuUserX aria-hidden />, 'Not accepted')}
        {isManager(me) && <>
          <span className="ca-tabs__group">My reviews</span>
          {T('review', <LuClipboardList aria-hidden />, 'For your review', toReview)}
          {T('reviewed', <LuClipboardCheck aria-hidden />, 'Reviewed')}
        </>}
        {(canDo(me, 'business') || canDo(me, 'admin')) && <span className="ca-tabs__group">{canDo(me, 'admin') ? 'Team' : 'Other'}</span>}
        {canDo(me, 'admin') && T('staff', <LuUsers aria-hidden />, 'Staff accounts')}
        {canDo(me, 'business') && <Link to="/business/admin" className="ca-tabs__link"><LuHandshake aria-hidden /> Business inquiries <LuExternalLink aria-hidden /></Link>}
        <span className="ca-tabs__sep" aria-hidden />
        {T('bin', <LuTrash2 aria-hidden />, 'Deleted')}
        <MyPassword me={me} token={token} />
        <button type="button" className="ca-tabs__out" onClick={onSignOut}><LuLogOut aria-hidden /> Sign out</button>
      </nav>
      <div className="ca-ws__main">
      {canDo(me, 'admin') && <div hidden={tab !== 'staff'}>
        <Head title="Staff accounts" text="Give each person their own sign-in and choose what they can open. Every change in the inboxes is saved with their name." />
        <StaffAccounts token={token} demo={demo} active={tab === 'staff'} onSignOut={onSignOut} />
      </div>}
      <div hidden={tab !== 'jobs'}><Editor token={token} demo={demo} onSignOut={onSignOut} /></div>
      <div hidden={tab !== 'inbox'}>
        <Head title="Inbox" text="New job applications with CVs and job-alert sign-ups. Tick the CVs you like to send them to the manager who decides, reply with a template, or move an application to the next step." />
        <AdminInbox {...common} onCount={setUnread} kinds={['application', 'alert']} stages={['new']} active={tab === 'inbox'} pick />
      </div>
      <div hidden={tab !== 'sent'}>
        <Head title="Sent to manager" text="CVs you sent to a hiring manager, with their choice: Interview, Maybe or Not suitable. Then book the interview or send the reply from here." />
        <AdminInbox {...common} onCount={noop} kinds={['application']} stages={['review']} active={tab === 'sent'} />
      </div>
      {isManager(me) && <>
        <div hidden={tab !== 'review'}>
          <Head title="For your review" text="CVs HR picked for you. Open each CV and choose: Interview, Maybe or Not suitable. HR sees your choice straight away." />
          <AdminInbox {...common} onCount={setToReview} kinds={['application']} active={tab === 'review'} reviewer="todo" me={me.username} />
        </div>
        <div hidden={tab !== 'reviewed'}>
          <Head title="Reviewed" text="CVs you have already chosen for. You can still change your choice." />
          <AdminInbox {...common} onCount={noop} kinds={['application']} active={tab === 'reviewed'} reviewer="done" me={me.username} />
        </div>
      </>}
      <div hidden={tab !== 'interviews'}>
        <Head title="Interviews" text="Scheduled interviews. Click a day in the calendar to see who is coming." />
        <AdminInbox {...common} onCount={noop} kinds={['application']} stages={['interview']} active={tab === 'interviews'} calendar />
      </div>
      <div hidden={tab !== 'accepted'}>
        <Head title="Accepted" text="Candidates who received an offer. Their CVs stay here." />
        <AdminInbox {...common} onCount={noop} kinds={['application']} stages={['accepted']} active={tab === 'accepted'} />
      </div>
      <div hidden={tab !== 'rejected'}>
        <Head title="Not accepted" text="Candidates who were not selected. Their CVs are kept on file for future openings." />
        <AdminInbox {...common} onCount={noop} kinds={['application']} stages={['rejected']} active={tab === 'rejected'} />
      </div>
      <div hidden={tab !== 'bin'}>
        <Head title="Deleted" text="Deleted applications and job alerts. Restore an item to put it back where it was, or delete it forever." />
        <AdminInbox {...common} onCount={noop} kinds={['application', 'alert']} active={tab === 'bin'} bin />
      </div>
      </div>
      </div>
    </>
  )
}

/** What a hiring manager sees: only the CVs HR sent them. */
function ManagerWorkspace({ me, token, demo, onSignOut }: { me: Me; token: string; demo: boolean; onSignOut: () => void }) {
  type Tab = 'review' | 'reviewed'
  const [tab, setTab] = useState<Tab>(() => { try { return location.hash === '#reviewed' ? 'reviewed' : 'review' } catch { return 'review' } })
  const [count, setCount] = useState(0)
  const noop = () => {}
  const T = (k: Tab, icon: React.ReactNode, label: string, badge = 0) => (
    <button type="button" role="tab" aria-selected={tab === k} className={tab === k ? 'is-on' : ''} onClick={() => setTab(k)}>{icon} {label}{badge > 0 && <span className="ca-tabs__n">{badge}</span>}</button>
  )
  const Head = ({ title, text }: { title: string; text: string }) => (
    <div className="ca-ed__head" style={{ marginBottom: 18 }}><div><h1>{title}{demo && <span className="ca-tag">Demo</span>}</h1><p>{text}</p></div></div>
  )
  const common = { token, demo, onSignOut, kinds: ['application'] as ['application'] }
  return (
    <div className="ca-ws">
      <nav className="ca-tabs" role="tablist" aria-label="Your reviews" aria-orientation="vertical">
        <Who me={me} />
        <span className="ca-tabs__group">CVs from HR</span>
        {T('review', <LuClipboardList aria-hidden />, 'For your review', count)}
        {T('reviewed', <LuClipboardCheck aria-hidden />, 'Reviewed')}
        <span className="ca-tabs__sep" aria-hidden />
        <MyPassword me={me} token={token} />
        <button type="button" className="ca-tabs__out" onClick={onSignOut}><LuLogOut aria-hidden /> Sign out</button>
      </nav>
      <div className="ca-ws__main">
        <div hidden={tab !== 'review'}>
          <Head title="For your review" text="CVs HR picked for you. Open each CV and choose: Interview, Maybe or Not suitable. HR sees your choice straight away." />
          <AdminInbox {...common} onCount={setCount} active={tab === 'review'} reviewer="todo" me={me.username} />
        </div>
        <div hidden={tab !== 'reviewed'}>
          <Head title="Reviewed" text="CVs you have already chosen for. You can still change your choice." />
          <AdminInbox {...common} onCount={noop} active={tab === 'reviewed'} reviewer="done" me={me.username} />
        </div>
      </div>
    </div>
  )
}

/** One staff sign-in for the whole website: username "hr" opens the careers admin, "business" opens business inquiries. */
export function StaffLogin({ page, onToken, onDemo }: { page?: 'careers' | 'business'; onToken?: (t: string) => void; onDemo?: () => void }) {
  const { navigate } = useRouter()
  const [user, setUser] = useState('')
  const [pw, setPw] = useState(''); const [show, setShow] = useState(false)
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false)
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setErr('')
    if (!user.trim() || !pw) { setErr('Enter your username and password.'); return }
    if (!API_AVAILABLE) { setErr('Sign-in works once the website is online.'); return }
    setBusy(true)
    try {
      const r = await fetch(`${CAREERS_API}?action=login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: user.trim(), password: pw }) })
      const d = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error(d.error || 'Sign-in failed. Please try again.')
      const roles: string[] = Array.isArray(d.roles) ? d.roles : [d.role === 'business' ? 'business' : 'careers']
      const me: Me = { name: d.name || user.trim(), username: d.username || user.trim().toLowerCase(), roles }
      signOutAll(); setMe(me)
      const careersAdmin = canDo(me, 'careers') || isManager(me)
      if (careersAdmin) setToken(d.token)
      if (canDo(me, 'business')) setBiz(d.token)
      const dest: 'careers' | 'business' = careersAdmin ? 'careers' : 'business'
      if (page && (page === 'careers' ? careersAdmin : canDo(me, page)) && onToken) onToken(d.token)
      else navigate(dest === 'business' ? '/business/admin' : '/careers/admin')
    } catch (x) { setErr((x as Error).message === 'Failed to fetch' ? 'Couldn’t reach the server. Check your connection and try again.' : (x as Error).message) }
    finally { setBusy(false) }
  }
  return (
    <div className="ca-login">
      <span className="ca-login__icon"><LuLock aria-hidden /></span>
      <h1>Staff sign-in</h1>
      <p>For ASEC staff only. Sign in with your own username and password.</p>
      <form onSubmit={submit} noValidate>
        <label htmlFor="ca-user">Username</label>
        <input id="ca-user" className="ca-user" type="text" autoComplete="username" autoCapitalize="none" spellCheck={false} value={user} onChange={(e) => { setUser(e.target.value); setErr('') }} />
        <label htmlFor="ca-pw">Password</label>
        <div className="ca-pw">
          <input id="ca-pw" type={show ? 'text' : 'password'} autoComplete="current-password" value={pw} onChange={(e) => { setPw(e.target.value); setErr('') }} aria-invalid={!!err || undefined} aria-describedby={err ? 'ca-err' : undefined} />
          <button type="button" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'}>{show ? <LuEyeOff /> : <LuEye />}</button>
        </div>
        {err && <p className="ca-err" id="ca-err" role="alert">{err}</p>}
        <button className="btn btn--primary" type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
      {!API_AVAILABLE && onDemo && <button type="button" className="ca-demo" onClick={onDemo}>Open the demo (preview only — nothing is saved)</button>}
      <Link to="/" className="ca-back">← Back to the website</Link>
    </div>
  )
}

export function StaffLoginPage() {
  return <section className="ca"><div className="container"><StaffLogin /></div></section>
}

function Editor({ token, demo, onSignOut }: { token: string; demo: boolean; onSignOut: () => void }) {
  const [jobs, setJobs] = useState<EditableJob[]>([])
  const [loading, setLoading] = useState(!demo)
  const [dirty, setDirty] = useState(false)
  const [msg, setMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null)
  const [saving, setSaving] = useState(false)
  const [open, setOpen] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const me = getMe()
  const isAdmin = me.roles.includes('admin')
  /** A job belongs to whoever posted it; only they or an administrator can change it. Older jobs have no owner and stay open to everyone. */
  const canEdit = (j: EditableJob) => demo || isAdmin || !j.owner || j.owner === (me.username || 'hr')

  useEffect(() => {
    if (demo) { setJobs([{ ...blank(), slug: 'demo-1', title: 'Senior PLC Engineer', department: 'Automation', location: 'Cairo, Egypt', summary: 'Lead PLC and SCADA projects for cement plants.', responsibilities: ['Design PLC logic', 'Commission control systems'], requirements: ['5+ years PLC experience', 'Siemens TIA Portal'] }]); return }
    fetch(`${CAREERS_API}?all=1`, { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' })
      .then(async (r) => {
        const d = await r.json().catch(() => ({})); if (r.status === 401) { onSignOut(); return } if (!r.ok) throw new Error(d.error)
        // Cloudflare can take up to a minute to show a new save everywhere; if this browser saved something newer, show that.
        const mine = lastSave()
        if (mine && mine.savedAt > (Number(d.savedAt) || 0)) setJobs(mine.jobs)
        else setJobs(d.jobs || [])
      })
      .catch((x) => setMsg({ kind: 'err', text: (x as Error).message || 'Couldn’t load the job list.' }))
      .finally(() => setLoading(false))
  }, [token, demo])

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (dirty) { e.preventDefault(); e.returnValue = '' } }
    window.addEventListener('beforeunload', warn); return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  const update = (list: EditableJob[]) => { setJobs(list); setDirty(true); setMsg(null) }
  const patch = (i: number, p: Partial<EditableJob>) => update(jobs.map((j, k) => (k === i ? { ...j, ...p } : j)))
  const move = (i: number, d: number) => { const n = [...jobs]; const t = n[i]; n[i] = n[i + d]; n[i + d] = t; update(n) }
  const add = () => { const j = blank(); update([j, ...jobs]); setOpen(j.slug) }
  /** Deleting saves straight away, so a deleted job can't come back by forgetting to press Save. */
  const remove = (i: number) => {
    if (!canEdit(jobs[i])) { setMsg({ kind: 'err', text: `Only ${jobs[i].ownerName || 'the person who posted it'} or an administrator can delete this job.` }); return }
    if (!window.confirm(`Delete “${jobs[i].title || 'this job'}”? It will be removed from the Careers page straight away.`)) return
    const rest = jobs.filter((_, k) => k !== i)
    if (rest.some((j) => !j.title.trim())) { update(rest); setMsg({ kind: 'err', text: 'Deleted here — give every remaining job a title, then press Save and publish.' }); return }
    setJobs(rest); save(rest, 'Deleted. The Careers page will update within about a minute.')
  }

  const save = async (src: EditableJob[] = jobs, okText = 'Saved. The Careers page will update within about a minute.') => {
    const jobs = src
    const missing = jobs.findIndex((j) => !j.title.trim())
    if (missing >= 0) { setOpen(jobs[missing].slug); setMsg({ kind: 'err', text: 'Every job needs a title before saving.' }); return }
    const list = jobs.map((j) => ({ ...j, slug: j.slug.startsWith('job-') && j.title ? `${slugify(j.title)}-${j.slug.slice(4)}` : j.slug }))
    if (demo) { setJobs(list); setDirty(false); setMsg({ kind: 'ok', text: 'Demo only — on the live site this publishes the changes to the Careers page.' }); return }
    setSaving(true)
    try {
      const r = await fetch(CAREERS_API, { method: 'PUT', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ jobs: list }) })
      const d = await r.json().catch(() => ({}))
      if (r.status === 401) { setMsg({ kind: 'err', text: 'Your session expired. Copy any unsaved text, then sign in again.' }); return }
      if (!r.ok) throw new Error(d.error || 'Saving failed.')
      setJobs(d.jobs); setDirty(false)
      setMsg(d.blocked ? { kind: 'err', text: `Saved, but ${d.blocked} change(s) to jobs posted by someone else were not applied.` } : { kind: 'ok', text: okText })
      try { localStorage.setItem(LAST_KEY, JSON.stringify({ savedAt: Number(d.savedAt) || Date.now(), jobs: d.jobs })) } catch {}
    } catch (x) { setMsg({ kind: 'err', text: (x as Error).message }) } finally { setSaving(false) }
  }

  const importCsv = async (f: File) => {
    if (!/\.csv$/i.test(f.name)) { setMsg({ kind: 'err', text: 'Please choose a CSV file. In Excel use File → Save As → CSV UTF-8.' }); return }
    const rows = csvToJobs(await f.text())
    if (!rows.length) { setMsg({ kind: 'err', text: 'No jobs found. The first row must contain the column titles (Title, Department, …).' }); return }
    const replace = jobs.length === 0 || window.confirm(`Found ${rows.length} job(s). Press OK to REPLACE the current list, or Cancel to ADD them to it.`)
    update(replace ? rows : [...rows, ...jobs]); setMsg({ kind: 'ok', text: `${rows.length} job(s) imported. Review them, then press Save to publish.` })
  }
  const exportCsv = () => {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([jobsToCsv(jobs)], { type: 'text/csv;charset=utf-8' }))
    a.download = 'ASEC-careers-jobs.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }

  const visible = jobs.filter((j) => j.show !== false).length
  return (
    <div className="ca-ed">
      <header className="ca-ed__head">
        <div>
          <h1>Careers admin{demo && <span className="ca-tag">Demo</span>}</h1>
          <p>{jobs.length} job{jobs.length === 1 ? '' : 's'} · {visible} shown on the Careers page{dirty && <strong> · unsaved changes</strong>}</p>
        </div>
        <div className="ca-ed__actions">
          <button type="button" className="ca-btn" onClick={() => fileRef.current?.click()}><LuUpload aria-hidden /> Import Excel (CSV)</button>
          <input ref={fileRef} type="file" accept=".csv,text/csv" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) importCsv(f); e.target.value = '' }} />
          <button type="button" className="ca-btn" onClick={exportCsv} disabled={!jobs.length}><LuDownload aria-hidden /> Download Excel (CSV)</button>
        </div>
      </header>

      <div className="ca-bar">
        <button type="button" className="btn btn--outline" onClick={add}><LuPlus aria-hidden /> Add a job</button>
        <button type="button" className="btn btn--primary" onClick={() => save()} disabled={saving || !dirty}><LuSave aria-hidden /> {saving ? 'Saving…' : 'Save and publish'}</button>
      </div>
      <div aria-live="polite">{msg && <p className={`ca-msg ca-msg--${msg.kind}`}>{msg.kind === 'ok' ? <LuCircleCheck aria-hidden /> : <LuTriangleAlert aria-hidden />}{msg.text}</p>}</div>

      {loading ? <p className="muted">Loading jobs…</p> : jobs.length === 0 ? (
        <div className="ca-empty"><h2>No jobs yet</h2><p>Press “Add a job”, or import your Excel list saved as CSV.</p></div>
      ) : (
        <ol className="ca-list">
          {jobs.map((j, i) => {
            const isOpen = open === j.slug
            const own = canEdit(j)
            return (
              <li key={j.slug} className={`ca-job ${j.show === false ? 'is-hidden' : ''} ${own ? '' : 'is-locked'}`}>
                <div className="ca-job__row">
                  <button type="button" className="ca-job__title" onClick={() => setOpen(isOpen ? null : j.slug)} aria-expanded={isOpen}>
                    <strong>{j.title || 'Untitled job'}</strong>
                    <span>{[j.department, j.location, j.type].filter(Boolean).join(' · ') || 'Click to edit'}</span>
                    <span className="ca-owner">{j.ownerName ? <>Posted by <b>{j.owner === me.username ? 'you' : j.ownerName}</b></> : 'Posted before personal accounts'}{!own && <> · <LuLock aria-hidden /> view only</>}</span>
                  </button>
                  <label className="ca-switch"><input type="checkbox" disabled={!own} checked={j.show !== false} onChange={(e) => patch(i, { show: e.target.checked })} /><span>{j.show !== false ? 'Shown' : 'Hidden'}</span></label>
                  <div className="ca-job__tools">
                    <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move up"><LuArrowUp /></button>
                    <button type="button" onClick={() => move(i, 1)} disabled={i === jobs.length - 1} aria-label="Move down"><LuArrowDown /></button>
                    <button type="button" onClick={() => remove(i)} aria-label="Delete job" className="is-danger" disabled={!own} title={own ? 'Delete job' : `Only ${j.ownerName || 'the owner'} or an administrator can delete this job`}><LuTrash2 /></button>
                  </div>
                </div>
                {isOpen && (
                  <fieldset className="ca-job__form" disabled={!own}>
                    {!own && <p className="ca-lock"><LuLock aria-hidden /><span>This job was posted by <b>{j.ownerName}</b>. Only they or an administrator can change it.</span></p>}
                    <label className="ca-f ca-f--wide">Job title *<input value={j.title} maxLength={120} onChange={(e) => patch(i, { title: e.target.value })} /></label>
                    <label className="ca-f">Department<input value={j.department} maxLength={80} onChange={(e) => patch(i, { department: e.target.value })} /></label>
                    <label className="ca-f">Location<input value={j.location} maxLength={80} placeholder="Cairo, Egypt" onChange={(e) => patch(i, { location: e.target.value })} /></label>
                    <label className="ca-f">Type<select value={j.type} onChange={(e) => patch(i, { type: e.target.value })}>{TYPES.map((t) => <option key={t}>{t}</option>)}</select></label>
                    <label className="ca-f ca-f--wide">Short description<textarea rows={3} value={j.summary} maxLength={1200} onChange={(e) => patch(i, { summary: e.target.value })} /></label>
                    <label className="ca-f">Responsibilities <em>one per line</em><textarea rows={5} value={j.responsibilities.join('\n')} onChange={(e) => patch(i, { responsibilities: e.target.value.split('\n') })} onBlur={(e) => patch(i, { responsibilities: e.target.value.split('\n').map((x) => x.trim()).filter(Boolean) })} /></label>
                    <label className="ca-f">Requirements <em>one per line</em><textarea rows={5} value={j.requirements.join('\n')} onChange={(e) => patch(i, { requirements: e.target.value.split('\n') })} onBlur={(e) => patch(i, { requirements: e.target.value.split('\n').map((x) => x.trim()).filter(Boolean) })} /></label>
                  </fieldset>
                )}
              </li>
            )
          })}
        </ol>
      )}
    </div>
  )
}

/* ---------------- Business inquiries: its own sign-in, separate from HR ---------------- */
const BIZ_KEY = 'asec-business-token'
const getBiz = () => { try { return sessionStorage.getItem(BIZ_KEY) || '' } catch { return '' } }
const setBiz = (t: string) => { try { t ? sessionStorage.setItem(BIZ_KEY, t) : sessionStorage.removeItem(BIZ_KEY) } catch {} }

export function BusinessAdmin() {
  const [token, setTok] = useState('')
  const [demo, setDemo] = useState(false)
  useEffect(() => { setTok(getBiz()) }, [])
  const signOut = () => { signOutAll(); setTok(''); setDemo(false) }
  return (
    <section className="ca">
      <div className="container">
        {token || demo ? <BusinessWorkspace token={token} demo={demo} onSignOut={signOut} />
          : <StaffLogin page="business" onToken={(t) => setTok(t)} onDemo={() => setDemo(true)} />}
      </div>
    </section>
  )
}

function BusinessWorkspace({ token, demo, onSignOut }: { token: string; demo: boolean; onSignOut: () => void }) {
  type Tab = 'inbox' | 'bin'
  const [tab, setTab] = useState<Tab>(() => { try { return location.hash === '#bin' ? 'bin' : 'inbox' } catch { return 'inbox' } })
  const [unread, setUnread] = useState(0)
  const [me] = useState<Me>(() => (demo ? { name: 'Demo', username: 'demo', roles: ['business'] } : getMe()))
  const T = (k: Tab, icon: React.ReactNode, label: string, badge = 0) => (
    <button type="button" role="tab" aria-selected={tab === k} className={tab === k ? 'is-on' : ''} onClick={() => setTab(k)}>{icon} {label}{badge > 0 && <span className="ca-tabs__n">{badge}</span>}</button>
  )
  const Head = ({ title, text }: { title: string; text: string }) => (
    <div className="ca-ed__head" style={{ marginBottom: 18 }}><div><h1>{title}{demo && <span className="ca-tag">Demo</span>}</h1><p>{text}</p></div></div>
  )
  const common = { token, demo, onSignOut }
  return (
    <div className="ca-ws">
      <nav className="ca-tabs" role="tablist" aria-label="Business inquiries sections" aria-orientation="vertical">
        <Who me={me} />
        <span className="ca-tabs__group">Business</span>
        {T('inbox', <LuHandshake aria-hidden />, 'Business inquiries', unread)}
        {canDo(me, 'careers') && <Link to="/careers/admin" className="ca-tabs__link"><LuBriefcase aria-hidden /> Careers admin <LuExternalLink aria-hidden /></Link>}
        <span className="ca-tabs__sep" aria-hidden />
        {T('bin', <LuTrash2 aria-hidden />, 'Deleted')}
        <MyPassword me={me} token={token} />
        <button type="button" className="ca-tabs__out" onClick={onSignOut}><LuLogOut aria-hidden /> Sign out</button>
      </nav>
      <div className="ca-ws__main">
        <div hidden={tab !== 'inbox'}>
          <Head title="Business inquiries" text="Messages from the Contact Us form: quote requests, site visits, partnerships and service questions." />
          <AdminInbox {...common} onCount={setUnread} kinds={['contact']} active={tab === 'inbox'} />
        </div>
        <div hidden={tab !== 'bin'}>
          <Head title="Deleted" text="Deleted business inquiries. Restore one to put it back, or delete it forever." />
          <AdminInbox {...common} onCount={() => {}} kinds={['contact']} active={tab === 'bin'} bin />
        </div>
      </div>
    </div>
  )
}
