import React, { useEffect, useMemo, useState } from 'react'
import { LuDownload, LuTrash2, LuUndo2, LuMail, LuMailOpen, LuRefreshCw, LuFileText, LuBriefcase, LuMessageSquare, LuBell, LuSearch, LuX, LuSend } from 'react-icons/lu'
import { INBOX_API, API_BASE } from '../content/live-jobs'
import { company } from '../content/company'
import { ReplyTemplates, fmtDate, fmtTime, type Stage, type Interview } from '../components/ReplyTemplates'
import { InterviewCalendar } from '../components/InterviewCalendar'

type Kind = 'application' | 'contact' | 'alert'
interface Summary { id: string; kind: Kind; at: number; read: boolean; name: string; email: string; title: string; cv?: { name: string; size: number }; stage?: Stage; interview?: Interview; deleted?: number }
const STAGE_LABEL: Record<Stage, string> = { new: 'Inbox', interview: 'Interviews', accepted: 'Accepted', rejected: 'Not accepted' }
interface Full extends Summary { phone?: string; company?: string; country?: string; category?: string; department?: string; position?: string; subject?: string; area?: string; message?: string; history?: { at: number; by: string; a: string }[] }

const KIND: Record<Kind, { label: string; icon: React.ReactNode }> = {
  application: { label: 'Job application', icon: <LuBriefcase aria-hidden /> },
  contact: { label: 'Business inquiry', icon: <LuMessageSquare aria-hidden /> },
  alert: { label: 'Job alert', icon: <LuBell aria-hidden /> },
}
const when = (t: number) => new Date(t).toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
const mb = (n: number) => `${(n / 1024 / 1024).toFixed(2)} MB`

/* ---- Email selected CVs to the person in charge ---- */
const MGR_KEY = 'asec-manager-emails'
const savedEmails = (): string[] => { try { const v = JSON.parse(localStorage.getItem(MGR_KEY) || '[]'); return Array.isArray(v) ? v : [] } catch { return [] } }
const rememberEmail = (e: string) => { try { localStorage.setItem(MGR_KEY, JSON.stringify([e, ...savedEmails().filter((x) => x !== e)].slice(0, 8))) } catch {} }
const emailOk = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e)
const b64 = (u: Uint8Array) => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s).replace(/.{76}/g, '$&\r\n') }
const utf8 = (t: string) => new TextEncoder().encode(t)
const hdr = (t: string) => (/^[\x20-\x7e]*$/.test(t) ? t : `=?UTF-8?B?${b64(utf8(t)).replace(/\r\n/g, '')}?=`)
/**
 * A ready-to-send email (.eml). "X-Unsent: 1" makes Outlook open it as a new message (not a received one),
 * with the recipient, subject, text and CVs filled in, so HR only checks it and presses Send.
 */
/** CVs go out from the careers mailbox. */
const FROM = company.contact.hrEmail || 'careers@asecautomation.com'
function makeEml(to: string, subject: string, text: string, files: { name: string; type: string; data: Uint8Array }[]) {
  const B = `asec-${Date.now().toString(36)}`
  const out = [`From: ${FROM}`, `To: ${to}`, `Subject: ${hdr(subject)}`, 'X-Unsent: 1', 'MIME-Version: 1.0', `Content-Type: multipart/mixed; boundary="${B}"`, '',
    `--${B}`, 'Content-Type: text/plain; charset=UTF-8', 'Content-Transfer-Encoding: base64', '', b64(utf8(text))]
  for (const f of files) {
    const name = hdr(f.name.replace(/["\\\r\n]/g, ''))
    out.push(`--${B}`, `Content-Type: ${f.type || 'application/octet-stream'}; name="${name}"`, 'Content-Transfer-Encoding: base64',
      `Content-Disposition: attachment; filename="${name}"`, '', b64(f.data))
  }
  out.push(`--${B}--`, '')
  return new Blob([out.join('\r\n')], { type: 'message/rfc822' })
}
const saveFile = (blob: Blob, name: string) => { const u = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = u; a.download = name.replace(/[–—]/g, '-'); document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60e3) }

/** The website inbox: every application (with CV), contact message and job-alert sign-up. */
/** pick: HR can tick applications and email their CVs to the person in charge. */
export function AdminInbox({ token, demo, onSignOut, onCount, kinds = ['application', 'contact', 'alert'], stages, active = true, calendar = false, bin = false, pick = false }: { token: string; demo: boolean; onSignOut: () => void; onCount: (n: number) => void; kinds?: Kind[]; stages?: Stage[]; active?: boolean; calendar?: boolean; bin?: boolean; pick?: boolean }) {
  const fits = (i: Summary) => (bin ? !!i.deleted : !i.deleted) && kinds.includes(i.kind) && (bin || (i.kind !== 'application' || !stages || stages.includes(i.stage || 'new')))
  const keep = (l: Summary[]) => l.filter(fits)
  const [day, setDay] = useState('')
  const business = kinds.length === 1 && kinds[0] === 'contact'
  const [items, setItems] = useState<Summary[]>([])
  const [loading, setLoading] = useState(!demo)
  const [err, setErr] = useState('')
  const [filter, setFilter] = useState<'all' | Kind>('all')
  const [open, setOpen] = useState<string | null>(null)
  const [q, setQ] = useState('')
  const [position, setPosition] = useState('')
  const [full, setFull] = useState<Record<string, Full>>({})
  const auth = { Authorization: `Bearer ${token}` }
  const [picked, setPicked] = useState<string[]>([])
  const [to, setTo] = useState(() => savedEmails()[0] || '')
  const [composing, setComposing] = useState(false)
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState('')
  const [preparing, setPreparing] = useState(false)
  /** Can the website send the email itself (Microsoft 365 connected)? Otherwise Send makes an Outlook file. */
  const [direct, setDirect] = useState(false)
  const [from, setFrom] = useState(FROM)
  const [busy, setBusy] = useState(false)
  const [flash, setFlash] = useState('')
  useEffect(() => { if (!flash) return; const t = setTimeout(() => setFlash(''), 9000); return () => clearTimeout(t) }, [flash])
  /** While the email bar is open, hide the WhatsApp bubble so it doesn't cover it. */
  useEffect(() => { const on = pick && picked.length > 0; document.body.classList.toggle('has-ib-bar', on); if (!on) setComposing(false); return () => document.body.classList.remove('has-ib-bar') }, [pick, picked.length])

  const load = () => {
    if (demo) {
      setItems(keep([
        { id: 'd1', kind: 'application', at: Date.now() - 3600e3, read: false, name: 'Ahmed Hassan', email: 'ahmed@example.com', title: 'Senior PLC Engineer', cv: { name: 'Ahmed-Hassan-CV.pdf', size: 412000 } },
        { id: 'd2', kind: 'contact', at: Date.now() - 86400e3, read: true, name: 'Mona Adel', email: 'mona@example.com', title: 'MCC upgrade for a cement plant' },
        { id: 'd3', kind: 'alert', at: Date.now() - 2 * 86400e3, read: true, name: '', email: 'candidate@example.com', title: 'Automation & control' },
        { id: 'd4', kind: 'application', at: Date.now() - 3 * 86400e3, read: true, name: 'Sample Candidate', email: 'sample@example.com', title: 'Mechanical Tendering Engineer', stage: 'interview', interview: { date: new Date(Date.now() + 2 * 86400e3).toISOString().slice(0, 10), time: '11:00', interviewer: 'Eng. Interviewer' } },
      ])); return
    }
    setLoading(true); setErr('')
    fetch(INBOX_API, { headers: auth, cache: 'no-store' })
      .then(async (r) => { const d = await r.json().catch(() => ({})); if (r.status === 401) { onSignOut(); return } if (!r.ok) throw new Error(d.error); setItems(keep(d.items || [])) })
      .catch((x) => setErr((x as Error).message || 'Couldn’t load the inbox.'))
      .finally(() => setLoading(false))
  }
  useEffect(() => { if (active) { load(); setPicked([]) } }, [token, demo, active])
  useEffect(() => { onCount(items.filter((i) => !i.read).length) }, [items])

  /** Job titles people applied for, with counts, so HR can see everyone who applied to one role. */
  const positions = useMemo(() => {
    const m = new Map<string, number>()
    items.filter((i) => i.kind === 'application').forEach((i) => { const t = (i.title || 'Open application').trim(); m.set(t, (m.get(t) || 0) + 1) })
    return [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
  }, [items])
  const norm = (t: string) => t.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[–—]/g, '-')
  const shown = useMemo(() => {
    const words = norm(q).split(/\s+/).filter(Boolean)
    return items.filter((i) => {
      if (filter !== 'all' && i.kind !== filter) return false
      if (position && (i.kind !== 'application' || (i.title || 'Open application').trim() !== position)) return false
      if (!words.length) return true
      const hay = norm(`${i.title} ${i.name} ${i.email} ${KIND[i.kind].label} ${i.interview?.interviewer || ''}`)
      return words.every((w) => hay.includes(w))
    }).filter((i) => !day || i.interview?.date === day)
      .sort((a, b) => calendar ? `${a.interview?.date}${a.interview?.time}`.localeCompare(`${b.interview?.date}${b.interview?.time}`) : 0)
  }, [items, filter, q, position, day, calendar])
  const calItems = useMemo(() => items.filter((i) => i.interview?.date).map((i) => ({ id: i.id, name: i.name || i.email, title: i.title, date: i.interview!.date, time: i.interview!.time, interviewer: i.interview!.interviewer })), [items])

  /** Move an application between Inbox / Interviews / Accepted / Not accepted (saved on the server). */
  const setStage = async (it: Summary, stage: Stage, interview?: Interview) => {
    const next = { ...it, stage, ...(interview ? { interview } : {}) }
    setItems((l) => (fits(next) ? l.map((i) => (i.id === it.id ? next : i)) : l.filter((i) => i.id !== it.id)))
    if (!fits(next)) setOpen(null)
    if (!demo) await fetch(`${INBOX_API}?id=${encodeURIComponent(it.id)}`, { method: 'PATCH', headers: { ...auth, 'Content-Type': 'application/json' }, body: JSON.stringify(interview ? { stage, interview } : { stage }) }).catch(() => {})
  }
  useEffect(() => {
    if (!pick || !active) return
    if (demo) { setDirect(true); return }
    fetch(`${INBOX_API}?action=mail`, { headers: auth, cache: 'no-store' }).then((r) => r.json()).then((d) => { setDirect(d.direct === true); if (d.from) setFrom(d.from) }).catch(() => setDirect(false))
  }, [pick, active, demo])
  /** Send straight from the careers mailbox (no download, no Outlook step). */
  const sendDirect = async () => {
    const list = pickedItems(); const addr = to.trim()
    setErr(''); setFlash('')
    if (!addr.split(/[,;\s]+/).filter(Boolean).every(emailOk)) { setErr('Enter the email address of the person you are sending to.'); return }
    if (!subject.trim()) { setErr('Write a subject.'); return }
    if (!body.trim()) { setErr('Write your message.'); return }
    setBusy(true)
    try {
      if (!demo) {
        const r = await fetch(`${INBOX_API}?action=send`, { method: 'POST', headers: { ...auth, 'Content-Type': 'application/json' }, body: JSON.stringify({ to: addr, subject, text: body, ids: list.map((i) => i.id) }) })
        const d = await r.json().catch(() => ({}))
        if (r.status === 401) { onSignOut(); return }
        if (!r.ok) throw new Error(d.error || 'The email could not be sent. Please try again.')
      }
      addr.split(/[,;\s]+/).filter(Boolean).forEach(rememberEmail)
      setItems((l) => l.map((i) => (picked.includes(i.id) ? { ...i, read: true } : i)))
      setPicked([]); setComposing(false)
      setFlash(`Sent to ${addr} from ${from}${demo ? ' (demo: nothing was sent)' : ''}.`)
    } catch (x) { setErr((x as Error).message) } finally { setBusy(false) }
  }
  const togglePick = (id: string) => setPicked((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]))
  /** The CV file itself, through a short-lived signed link. */
  const cvFile = async (it: Summary) => {
    const r = await fetch(`${INBOX_API}?cv=${encodeURIComponent(it.id)}&mode=download`, { headers: auth, cache: 'no-store' })
    const d = await r.json().catch(() => ({}))
    if (!r.ok || !d.url) throw new Error(`Couldn’t get the CV of ${it.name || it.email}.`)
    const f = await fetch(API_BASE + d.url, { cache: 'no-store' })
    if (!f.ok) throw new Error(`Couldn’t download the CV of ${it.name || it.email}.`)
    return { name: it.cv?.name || 'CV.pdf', type: f.headers.get('Content-Type') || 'application/octet-stream', blob: await f.blob() }
  }
  const pickedItems = () => items.filter((i) => picked.includes(i.id))
  /** The email lists only the role and the CV file of each selected application. */
  const emailText = (list: Summary[]) => {
    const role = (i: Summary) => (i.title || 'Open application').trim()
    const groups = new Map<string, string[]>()
    list.forEach((i) => groups.set(role(i), [...(groups.get(role(i)) || []), i.cv ? i.cv.name : '(no CV attached)']))
    const roles = [...groups.keys()]
    const cvs = list.length === 1 ? 'the attached CV' : `the ${list.length} attached CVs`
    const bullets = (r: string) => groups.get(r)!.map((c) => `• ${c}`).join('\n')
    const lines = roles.length === 1 ? [bullets(roles[0])] : roles.map((r) => `${r}:\n${bullets(r)}`)
    return { subject: `CVs for your review — ${roles.length === 1 ? roles[0] : `${roles.length} roles`}`,
      text: `Hello,\n\nPlease review ${cvs}${roles.length === 1 ? ` for the ${roles[0]} role` : ''} and let us know who you would like to interview.\n\n${lines.join('\n\n')}\n\nBest regards,\nHR Team` }
  }
  /**
   * attach: build a ready-to-send Outlook email with the CVs attached.
   * Otherwise: download the CVs and open an email (for Outlook on the web), so HR attaches them by hand.
   */
  /** Open the email form, filled in with the selected candidates (HR can change everything). */
  const compose = () => {
    setErr(''); setFlash(''); setComposing(true); setPreparing(true)
    const t = emailText(pickedItems()); setSubject(t.subject); setBody(t.text); setPreparing(false)
  }
  const emailPicked = async (attach: boolean) => {
    const addr = to.trim(); const text = body.trim()
    setErr(''); setFlash('')
    if (!emailOk(addr)) { setErr('Enter the email address of the person you are sending to.'); return }
    if (!text) { setErr('Write your message.'); return }
    const list = pickedItems(); if (!list.length) return
    setBusy(true)
    try {
      const withCv = list.filter((i) => i.cv)
      const files = demo ? [] : await Promise.all(withCv.map(cvFile))
      if (attach) {
        const data = await Promise.all(files.map(async (f) => ({ name: f.name, type: f.type, data: new Uint8Array(await f.blob.arrayBuffer()) })))
        saveFile(makeEml(addr, subject, text, data), `${subject.replace(/[^\w\s()-]/g, '').trim() || 'CVs for review'}.eml`)
      } else {
        files.forEach((f) => saveFile(f.blob, f.name))
        // Let the downloads start before the email program takes over.
        await new Promise((r) => setTimeout(r, 1200))
        window.location.href = `mailto:${encodeURIComponent(addr)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`
      }
      rememberEmail(addr)
      list.filter((i) => !i.read).forEach((i) => setRead(i.id, true))
      setPicked([]); setComposing(false)
      setFlash(attach
        ? `Your email to ${addr} is ready${demo ? ' (demo: no CVs attached)' : ''}. Open the downloaded file: Outlook shows it from ${FROM} with the CVs attached. Press Send.`
        : `${demo ? 'Demo: no CVs downloaded. ' : ''}In the email that opened, choose ${FROM} as the sender, attach the downloaded ${files.length === 1 ? 'CV' : 'CVs'} and press Send.`)
    } catch (x) { setErr((x as Error).message || 'Something went wrong. Please try again.') } finally { setBusy(false) }
  }
  const pickPosition = (t: string) => { setPosition((p) => (p === t ? '' : t)); setFilter('application') }
  const count = (k: Kind) => items.filter((i) => i.kind === k).length

  const setRead = async (id: string, read: boolean) => {
    setItems((l) => l.map((i) => (i.id === id ? { ...i, read } : i)))
    if (!demo) await fetch(`${INBOX_API}?id=${encodeURIComponent(id)}`, { method: 'PATCH', headers: { ...auth, 'Content-Type': 'application/json' }, body: JSON.stringify({ read }) }).catch(() => {})
  }
  const toggle = async (it: Summary) => {
    if (open === it.id) { setOpen(null); return }
    setOpen(it.id)
    if (!it.read) setRead(it.id, true)
    if (!full[it.id]) {
      if (demo) { setFull((f) => ({ ...f, [it.id]: { ...it, phone: '+20 100 000 0000', position: it.title, message: 'Demo text — on the live site you see the full message or cover letter here.' } })); return }
      const r = await fetch(`${INBOX_API}?id=${encodeURIComponent(it.id)}`, { headers: auth, cache: 'no-store' })
      const d = await r.json().catch(() => ({}))
      if (r.ok) setFull((f) => ({ ...f, [it.id]: d.item }))
    }
  }
  /** Delete moves the item to the Deleted bin; it can be restored from there or deleted forever. */
  const setDeleted = async (it: Summary, deleted: boolean) => {
    setItems((l) => l.filter((i) => i.id !== it.id)); setOpen(null)
    if (!demo) await fetch(`${INBOX_API}?id=${encodeURIComponent(it.id)}`, { method: 'PATCH', headers: { ...auth, 'Content-Type': 'application/json' }, body: JSON.stringify({ deleted }) }).catch(() => {})
  }
  const purge = async (it: Summary) => {
    if (!window.confirm(`Delete this ${KIND[it.kind].label.toLowerCase()} from ${it.name || it.email} forever?${it.cv ? ' The CV will be deleted too.' : ''} This cannot be undone.`)) return
    setItems((l) => l.filter((i) => i.id !== it.id)); setOpen(null)
    if (!demo) await fetch(`${INBOX_API}?id=${encodeURIComponent(it.id)}`, { method: 'DELETE', headers: auth }).catch(() => {})
  }
  /** Ask the server for a short-lived signed link, then let the browser download or open it natively. */
  const openCv = async (it: Summary, mode: 'download' | 'view') => {
    if (demo) { window.alert('Demo only — on the live site this opens the CV.'); return }
    const tab = mode === 'view' ? window.open('', '_blank') : null
    try {
      const r = await fetch(`${INBOX_API}?cv=${encodeURIComponent(it.id)}&mode=${mode}`, { headers: auth, cache: 'no-store' })
      const d = await r.json().catch(() => ({}))
      if (r.status === 401) { tab?.close(); onSignOut(); return }
      if (!r.ok || !d.url) throw new Error()
      const link = API_BASE + d.url
      if (tab) tab.location.href = link
      else { const a = document.createElement('a'); a.href = link; a.download = it.cv?.name || 'cv'; document.body.appendChild(a); a.click(); a.remove() }
    } catch { tab?.close(); window.alert('The CV could not be opened. Please try again.') }
  }

  return (
    <div className="ib">
      <div className="ib__bar">
        <div className="ib__filters" role="tablist" aria-label="Filter inbox">
          {kinds.length > 1 && (['all', ...kinds] as const).map((k) => (
            <button key={k} type="button" role="tab" aria-selected={filter === k} className={filter === k ? 'is-on' : ''} onClick={() => setFilter(k)}>
              {k === 'all' ? `All (${items.length})` : `${KIND[k].label.replace(/y$/, 'ie')}s (${count(k)})`}
            </button>
          ))}
        </div>
        <button type="button" className="ca-btn" onClick={load}><LuRefreshCw aria-hidden /> Refresh</button>
      </div>
      <div className="ib__search" role="search">
        <LuSearch aria-hidden />
        <label className="sr-only" htmlFor="ib-q">Search the inbox</label>
        <input id="ib-q" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={business ? 'Search by subject, name, company or email…' : 'Search by job title, name or email — e.g. “Procurement Engineer”'} autoComplete="off" />
        {(q || position) && <button type="button" className="ib__clear" onClick={() => { setQ(''); setPosition('') }}><LuX aria-hidden /> Clear</button>}
      </div>
      {positions.length > 0 && (filter === 'all' || filter === 'application') && (
        <div className="ib__positions" aria-label="Applications by job title">
          <span className="ib__positions-label">Applied for:</span>
          {positions.map(([t, n]) => (
            <button key={t} type="button" className={position === t ? 'is-on' : ''} aria-pressed={position === t} onClick={() => pickPosition(t)}>{t} <b>{n}</b></button>
          ))}
        </div>
      )}
      {calendar && <InterviewCalendar items={calItems} day={day} onDay={setDay} />}
      {day && <p className="ib__result">Interviews on {fmtDate(day)} · <button type="button" className="ib__link" onClick={() => setDay('')}>show all</button></p>}
      {(q || position) && !loading && <p className="ib__result">{shown.length} {shown.length === 1 ? 'result' : 'results'}{position ? ` for “${position}”` : ''}{q ? ` matching “${q}”` : ''}</p>}
      {err && !composing && <p className="ca-msg ca-msg--err">{err}</p>}
      {flash && <p className="ca-msg ca-msg--ok ib__flash" role="status">{flash}</p>}
      {pick && picked.length > 0 && !composing && (
        <div className="ib-bar" role="region" aria-label="Selected CVs">
          <div className="ib-bar__in">
            <span className="ib-bar__count"><span><b>{picked.length}</b> {picked.length === 1 ? 'CV' : 'CVs'} selected</span>
              <button type="button" className="ib-bar__x" onClick={() => setPicked([])} aria-label="Clear selection" title="Clear selection"><LuX aria-hidden /></button></span>
            <button type="button" className="ib-bar__go" onClick={compose}><LuMail aria-hidden /> Write email</button>
          </div>
        </div>
      )}
      {pick && composing && (
        <div className="ib-mail__back" onClick={(e) => { if (e.target === e.currentTarget && !busy) setComposing(false) }}>
          <form className="ib-mail" role="dialog" aria-modal="true" aria-labelledby="ib-mail-h" noValidate
            onSubmit={(e) => { e.preventDefault(); if (direct) sendDirect(); else emailPicked(true) }} onKeyDown={(e) => { if (e.key === 'Escape' && !busy) setComposing(false) }}>
            <div className="ib-mail__head"><h2 id="ib-mail-h">New email</h2>
              <button type="button" className="ib-bar__x" onClick={() => setComposing(false)} aria-label="Close" disabled={busy}><LuX aria-hidden /></button></div>
            <div className="ib-mail__row"><span className="ib-mail__k">From</span><span className="ib-mail__from">{from}</span></div>
            <label className="ib-mail__row"><span className="ib-mail__k">To</span>
              <input type="email" list="ib-mgr-emails" value={to} onChange={(e) => { setTo(e.target.value); setErr('') }} placeholder="name@asecautomation.com" autoComplete="off" spellCheck={false} autoFocus aria-invalid={(!!err && !emailOk(to.trim())) || undefined} />
              <datalist id="ib-mgr-emails">{savedEmails().map((e) => <option key={e} value={e} />)}</datalist></label>
            <label className="ib-mail__row"><span className="ib-mail__k">Subject</span>
              <input value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={200} /></label>
            <label className="sr-only" htmlFor="ib-mail-body">Message</label>
            <textarea id="ib-mail-body" className="ib-mail__body" value={preparing ? 'Preparing…' : body} disabled={preparing} onChange={(e) => { setBody(e.target.value); setErr('') }} rows={12} />
            <div className="ib-mail__files" aria-label="Attachments">
              {pickedItems().map((i) => <span key={i.id} className="ib-mail__file"><LuFileText aria-hidden /> {i.cv ? i.cv.name : `${i.name || i.email} (no CV)`}</span>)}
            </div>
            {err && <p className="ib-bar__err" role="alert">{err}</p>}
            {!direct && <p className="ib-mail__note">Sending straight from the website isn’t switched on yet, so Send creates an Outlook email for you to send.</p>}
            <div className="ib-mail__foot">
              {direct ? <span className="ib-mail__web" /> : <button type="button" className="ib-mail__web" onClick={() => emailPicked(false)} disabled={busy || preparing}>Using Outlook on the web?</button>}
              <button type="button" className="ca-btn" onClick={() => setComposing(false)} disabled={busy}>Cancel</button>
              <button type="submit" className="ib-bar__go" disabled={busy || preparing}><LuSend aria-hidden /> {busy ? (direct ? 'Sending…' : 'Preparing…') : 'Send'}</button>
            </div>
          </form>
        </div>
      )}
      {loading ? <p className="muted">Loading inbox…</p> : shown.length === 0 ? (
        (q || position) && items.length ? <div className="ca-empty"><h2>No matches</h2><p>Nothing matches your search. Try another job title or clear the search.</p></div>
        : <div className="ca-empty"><h2>Nothing here yet</h2><p>{bin ? 'Deleted applications and messages appear here. Restore them, or delete them forever.' : business ? 'Messages sent through the Contact Us form (quotes, site visits, partnership and service questions) appear here.' : stages && !stages.includes('new') ? `Applications moved to ${stages.map((x) => STAGE_LABEL[x]).join(' / ')} appear here.` : 'New job applications and job-alert sign-ups from the website appear here.'}</p></div>
      ) : (
        <ul className="ib__list">
          {shown.map((it) => {
            const f = full[it.id]; const isOpen = open === it.id
            return (
              <li key={it.id} className={`ib__item ${it.read ? '' : 'is-new'} ${pick && it.kind === 'application' ? 'has-pick' : ''} ${picked.includes(it.id) ? 'is-picked' : ''}`}>
                {pick && it.kind === 'application' && <label className="ib__pick"><input type="checkbox" checked={picked.includes(it.id)} onChange={() => togglePick(it.id)} /><span className="sr-only">Select {it.name || it.email}</span></label>}
                <button type="button" className="ib__row" onClick={() => toggle(it)} aria-expanded={isOpen}>
                  <span className={`ib__kind ib__kind--${it.kind}`}>{KIND[it.kind].icon}</span>
                  <span className="ib__main"><strong>{it.name || it.email}</strong><span>{KIND[it.kind].label}{it.title ? ` · ${it.title}` : ''}</span>{it.interview && it.stage === 'interview' && <span className="ib__iv">Interview · {fmtDate(it.interview.date)}, {fmtTime(it.interview.time)} · {it.interview.interviewer}</span>}</span>
                  {it.cv && <span className="ib__cv"><LuFileText aria-hidden /> CV</span>}
                  <time className="ib__time">{bin && it.deleted && it.deleted > 1 ? `Deleted ${when(it.deleted)}` : when(it.at)}</time>
                </button>
                {isOpen && (
                  <div className="ib__body">
                    <dl className="kv" style={{ gridTemplateColumns: '130px 1fr' }}>
                      {f?.name && <><dt>Name</dt><dd>{f.name}</dd></>}
                      <dt>Email</dt><dd><a href={`mailto:${it.email}`}>{it.email}</a></dd>
                      {f?.phone && <><dt>Phone</dt><dd><a href={`tel:${f.phone}`}>{f.phone}</a></dd></>}
                      {f?.position && <><dt>Position</dt><dd>{f.position}</dd></>}
                      {f?.company && <><dt>Company</dt><dd>{f.company}</dd></>}
                      {f?.country && <><dt>Country</dt><dd>{f.country}</dd></>}
                      {f?.category && <><dt>Inquiry</dt><dd>{f.category}</dd></>}
                      {f?.department && f.department !== 'No preference' && <><dt>Department</dt><dd>{f.department}</dd></>}
                      {f?.subject && <><dt>Subject</dt><dd>{f.subject}</dd></>}
                      {f?.area && <><dt>Interested in</dt><dd>{f.area}</dd></>}
                      <dt>Received</dt><dd>{when(it.at)}</dd>
                      {it.kind === 'application' && <><dt>Status</dt><dd>{STAGE_LABEL[it.stage || 'new']}{bin ? ' (restores here)' : ''}</dd></>}
                      {it.interview && <><dt>Interview</dt><dd>{fmtDate(it.interview.date)}, {fmtTime(it.interview.time)} · {it.interview.interviewer}</dd></>}
                    </dl>
                    {f?.message && <div className="ib__msg">{f.message}</div>}
                    {!f && <p className="muted">Loading…</p>}
                    {it.kind === 'application' && !bin && <ReplyTemplates name={f?.name || it.name} email={it.email} position={f?.position || it.title} interview={it.interview} onSchedule={(iv) => setStage(it, 'interview', iv)} onMove={(st) => setStage(it, st)} />}
                    {it.kind === 'application' && !bin && (
                      <div className="ib__move"><span>Move to:</span>{(['new', 'interview', 'accepted', 'rejected'] as Stage[]).map((st) => (
                        <button key={st} type="button" className={(it.stage || 'new') === st ? 'is-on' : ''} disabled={(it.stage || 'new') === st} onClick={() => setStage(it, st)}>{STAGE_LABEL[st]}</button>
                      ))}</div>
                    )}
                    <div className="ib__actions">
                      {it.cv && <button type="button" className="btn btn--blue" onClick={() => openCv(it, 'view')}><LuFileText aria-hidden /> Open CV</button>}
                      {it.cv && <button type="button" className="btn btn--outline" onClick={() => openCv(it, 'download')}><LuDownload aria-hidden /> Download CV <small>({it.cv.name} · {mb(it.cv.size)})</small></button>}
                      <a className="btn btn--outline" href={`mailto:${it.email}?subject=${encodeURIComponent(it.kind === 'application' ? `Your application to ASEC Automation${it.title ? ` — ${it.title}` : ''}` : 'Re: your message to ASEC Automation')}`}><LuMail aria-hidden /> Reply by email</a>
                      <button type="button" className="ca-btn" onClick={() => setRead(it.id, !it.read)}>{it.read ? <><LuMail aria-hidden /> Mark as unread</> : <><LuMailOpen aria-hidden /> Mark as read</>}</button>
                      {bin ? <>
                        <button type="button" className="ca-btn" onClick={() => setDeleted(it, false)}><LuUndo2 aria-hidden /> Restore</button>
                        <button type="button" className="ca-btn is-danger" onClick={() => purge(it)}><LuTrash2 aria-hidden /> Delete forever</button>
                      </> : <button type="button" className="ca-btn is-danger" onClick={() => setDeleted(it, true)}><LuTrash2 aria-hidden /> Delete</button>}
                    </div>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
