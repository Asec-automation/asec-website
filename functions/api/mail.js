/**
 * Send email from the careers mailbox through Microsoft 365 (Microsoft Graph).
 *
 * Switched on by four Cloudflare settings (Workers → asec-website → Settings → Variables and Secrets):
 *   MS_TENANT_ID      secret  the company's Microsoft 365 tenant (directory) ID
 *   MS_CLIENT_ID      secret  the app registration's application (client) ID
 *   MS_CLIENT_SECRET  secret  the app registration's client secret
 *   MAIL_FROM         text    the mailbox to send from (default careers@asecautomation.com)
 * The app needs the Microsoft Graph application permission Mail.Send (admin consent), limited by IT to the
 * careers mailbox. Without these settings, nothing is sent and the admin falls back to an Outlook file.
 */
const GRAPH = 'https://graph.microsoft.com/v1.0'
const SMALL = 3 * 1024 * 1024 // Graph: attach up to 3 MB in one request; larger files use an upload session
const CHUNK = 320 * 1024 * 10 // upload in 3.2 MB pieces (must be a multiple of 320 KB)

export const mailFrom = (env) => (env.MAIL_FROM || 'careers@asecautomation.com').trim()
export const mailReady = (env) => !!(env.MS_TENANT_ID && env.MS_CLIENT_ID && env.MS_CLIENT_SECRET)

const b64 = (u8) => {
  if (typeof u8.toBase64 === 'function') return u8.toBase64()
  let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000))
  return btoa(s)
}

class MailError extends Error {}

async function token(env) {
  const r = await fetch(`https://login.microsoftonline.com/${encodeURIComponent(env.MS_TENANT_ID)}/oauth2/v2.0/token`, {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: env.MS_CLIENT_ID, client_secret: env.MS_CLIENT_SECRET, scope: 'https://graph.microsoft.com/.default', grant_type: 'client_credentials' }),
  })
  const d = await r.json().catch(() => ({}))
  if (!r.ok || !d.access_token) throw new MailError('Microsoft 365 refused the website’s sign-in. Ask IT to check the app registration and its secret.')
  return d.access_token
}

async function graph(t, path, body) {
  const r = await fetch(GRAPH + path, { method: 'POST', headers: { Authorization: `Bearer ${t}`, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined })
  if (!r.ok) {
    const d = await r.json().catch(() => ({}))
    const code = d.error?.code || r.status
    if (r.status === 403 || code === 'ErrorAccessDenied') throw new MailError('Microsoft 365 did not allow sending from the careers mailbox. Ask IT to give the website app permission to send as it.')
    if (r.status === 404 || code === 'ErrorInvalidUser' || code === 'MailboxNotEnabledForRESTAPI') throw new MailError('The careers mailbox was not found in Microsoft 365. Check MAIL_FROM.')
    throw new MailError(`Microsoft 365 could not send the email (${code}). Please try again.`)
  }
  return r.status === 202 || r.status === 204 ? {} : r.json().catch(() => ({}))
}

/**
 * Send one email from the careers mailbox, with files attached. Saved in the mailbox's Sent Items.
 * to: list of addresses; files: [{ name, type, data: ArrayBuffer }]
 */
export async function sendMail(env, { to, subject, text, files }) {
  const t = await token(env)
  const box = `/users/${encodeURIComponent(mailFrom(env))}`
  const draft = await graph(t, `${box}/messages`, {
    subject, body: { contentType: 'Text', content: text },
    toRecipients: to.map((address) => ({ emailAddress: { address } })),
  })
  if (!draft.id) throw new MailError('Microsoft 365 could not create the email. Please try again.')
  const msg = `${box}/messages/${encodeURIComponent(draft.id)}`
  for (const f of files) {
    const u8 = new Uint8Array(f.data)
    if (u8.length <= SMALL) {
      await graph(t, `${msg}/attachments`, { '@odata.type': '#microsoft.graph.fileAttachment', name: f.name, contentType: f.type || 'application/octet-stream', contentBytes: b64(u8) })
      continue
    }
    const s = await graph(t, `${msg}/attachments/createUploadSession`, { AttachmentItem: { attachmentType: 'file', name: f.name, size: u8.length, contentType: f.type || 'application/octet-stream' } })
    if (!s.uploadUrl) throw new MailError(`Microsoft 365 could not take the file ${f.name}. Please try again.`)
    for (let i = 0; i < u8.length; i += CHUNK) {
      const part = u8.subarray(i, Math.min(i + CHUNK, u8.length))
      const r = await fetch(s.uploadUrl, { method: 'PUT', headers: { 'Content-Type': 'application/octet-stream', 'Content-Range': `bytes ${i}-${i + part.length - 1}/${u8.length}` }, body: part })
      if (!r.ok) throw new MailError(`Uploading ${f.name} to Microsoft 365 failed. Please try again.`)
    }
  }
  await graph(t, `${msg}/send`)
}

export { MailError }
