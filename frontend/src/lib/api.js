const OFFLINE = 'Cannot reach the ClipForge server. Start the backend (python run.py) and try again.'

export async function api(path, { method = 'GET', json, body } = {}) {
  let response
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: { 'X-ClipForge': '1', ...(json ? { 'Content-Type': 'application/json' } : {}) },
      body: json ? JSON.stringify(json) : body,
    })
  } catch {
    throw Object.assign(new Error(OFFLINE), { status: 0 })
  }
  const data = await response.json().catch(() => null)
  if (!response.ok || data === null) throw Object.assign(new Error(data?.error || OFFLINE), { status: response.status })
  return data
}

// XMLHttpRequest is used here because fetch cannot report upload progress.
export function upload(path, form, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', `/api${path}`)
    xhr.setRequestHeader('X-ClipForge', '1')
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total)
    xhr.onload = () => {
      let data = null
      try { data = JSON.parse(xhr.responseText) } catch { /* not JSON */ }
      if (xhr.status < 300 && data) resolve(data)
      else reject(new Error(data?.error || OFFLINE))
    }
    xhr.onerror = () => reject(new Error(OFFLINE))
    xhr.send(form)
  })
}

// Carries a pasted link (or chosen template) across sign-in.
let memory = {}
const put = (k, v) => { memory[k] = v; try { sessionStorage.setItem(k, v) } catch { /* private mode */ } }
const take = (k) => {
  let v = memory[k]
  try { v ??= sessionStorage.getItem(k); sessionStorage.removeItem(k) } catch { /* private mode */ }
  delete memory[k]
  return v || ''
}
export const savePendingUrl = (url) => put('cf-url', url)
export const takePendingUrl = () => take('cf-url')
export const savePendingStyle = (id) => put('cf-style', id)
export const takePendingStyle = () => take('cf-style')
