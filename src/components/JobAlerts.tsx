import React, { useRef, useState } from 'react'
import { company } from '../content/company'
import { API_AVAILABLE, INBOX_API } from '../content/live-jobs'
import { href } from '../lib/router'
import { Arrow } from './ui'

const MAX_MB = 5
const OK_EXT = /\.(pdf|doc|docx)$/i
const AREAS = ['Any role', 'Automation & control', 'Electrical engineering', 'Panel workshop', 'Solar / PV', 'Site & commissioning', 'Sales & business development', 'Internships']

/** "Get notified of new jobs" — sends the sign-up to the HR mailbox (careers@) via FormSubmit. */
export function JobAlerts() {
  const [email, setEmail] = useState('')
  const [area, setArea] = useState('Any role')
  const [consent, setConsent] = useState(false)
  const [file, setFile] = useState<File | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const [honey, setHoney] = useState('')
  const [err, setErr] = useState('')
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle')
  const endpoint = company.careersEndpoint.replace('formsubmit.co/', 'formsubmit.co/ajax/')

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) { setErr('Please enter a valid email address.'); return }
    if (!file) { setErr('Please attach your CV so HR can match you to new roles.'); return }
    if (!OK_EXT.test(file.name)) { setErr('Please upload your CV as a PDF, DOC or DOCX file.'); return }
    if (file.size > MAX_MB * 1024 * 1024) { setErr(`The CV is larger than ${MAX_MB} MB.`); return }
    if (!consent) { setErr('Please agree so we can email you about new jobs.'); return }
    setErr('')
    if (honey) { setState('sent'); return }
    setState('sending')
    let saved = false
    if (API_AVAILABLE) {
      try {
        const fd = new FormData()
        fd.append('kind', 'alert'); fd.append('email', email.trim()); fd.append('area', area); fd.append('cv', file)
        const r = await fetch(INBOX_API, { method: 'POST', body: fd, headers: { Accept: 'application/json' } })
        const d = await r.json().catch(() => ({}))
        if (r.status === 400 || r.status === 429) { setErr(String(d.error || 'Please check the form.')); setState('idle'); return }
        saved = r.ok
      } catch { /* fall through */ }
    }
    try {
      const r = await fetch(endpoint, {
        method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ email: email.trim(), 'Area of interest': area, CV: file.name + ' (saved in the careers admin inbox)', formType: 'job-alert', _subject: `Job alert sign-up — ${area} — ${email.trim()}`, _template: 'table', _captcha: 'false', _replyto: email.trim() }),
      })
      const d = await r.json().catch(() => ({}))
      if (r.ok && String(d.success) !== 'false') saved = true
    } catch { /* email copy is optional */ }
    setState(saved ? 'sent' : 'error')
  }

  return (
    <div className="alerts panel reveal">
      <div className="alerts__text">
        <span className="eyebrow">Job alerts</span>
        <h2 className="h3">Get notified of new jobs.</h2>
        <p className="muted">Leave your email, the area you’re interested in and your CV. Our HR team will let you know when a matching role opens.</p>
      </div>
      {state === 'sent' ? (
        <div className="notice notice--ok" role="status">Thank you — you’re on the list. We’ll email you when a matching role opens.</div>
      ) : (
        <form className="alerts__form" onSubmit={submit} noValidate aria-label="Job alerts sign-up">
          <div className="alerts__row">
            <div className="field"><label htmlFor="ja-email">Email</label><input id="ja-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={!!err && !email ? true : undefined} /></div>
            <div className="field"><label htmlFor="ja-area">Area of interest</label><select id="ja-area" value={area} onChange={(e) => setArea(e.target.value)}>{AREAS.map((a) => <option key={a} value={a}>{a}</option>)}</select></div>
          </div>
          <div className="field">
            <label htmlFor="ja-cv">CV / résumé <span aria-hidden style={{ color: '#c53030' }}>*</span></label>
            <div className={`dropzone dropzone--sm ${err && !file ? 'is-error' : ''}`} onClick={() => fileRef.current?.click()}
              onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); const f = e.dataTransfer.files?.[0]; if (f) { setFile(f); setErr('') } }}>
              <input ref={fileRef} id="ja-cv" type="file" accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document" className="sr-only" onChange={(e) => { setFile(e.target.files?.[0] ?? null); setErr('') }} />
              {file ? <span><strong>{file.name}</strong> · {(file.size / 1024 / 1024).toFixed(2)} MB · <u>change file</u></span>
                : <span><strong>Click to attach</strong> or drag your CV here · PDF, DOC or DOCX, up to {MAX_MB} MB</span>}
            </div>
          </div>
          <div style={{ position: 'absolute', left: '-9999px' }} aria-hidden><label>Website<input tabIndex={-1} autoComplete="off" value={honey} onChange={(e) => setHoney(e.target.value)} /></label></div>
          <label className="check"><input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} /><span>I agree that ASEC Automation may store my CV and email me about job openings, as described in the <a href={href('/privacy')} style={{ textDecoration: 'underline' }}>Privacy Policy</a>. I can unsubscribe at any time.</span></label>
          {err && <span className="field__err" role="alert">{err}</span>}
          {state === 'error' && <div className="notice notice--err">Sorry — the sign-up could not be sent. Please try again later.</div>}
          <div><button className="btn btn--blue" type="submit" disabled={state === 'sending'}>{state === 'sending' ? 'Sending…' : 'Notify me'} <Arrow /></button></div>
        </form>
      )}
    </div>
  )
}
