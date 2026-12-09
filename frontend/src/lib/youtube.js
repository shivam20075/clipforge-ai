// Client-side URL check. The backend must validate again in Phase 3.
const HOSTS = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com'])
const ID = /^[A-Za-z0-9_-]{11}$/

export function parseYouTubeUrl(input) {
  const text = String(input ?? '').trim()
  if (!text) return { ok: false, error: 'Paste a YouTube link first.' }
  let url
  try {
    url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`)
  } catch {
    return { ok: false, error: 'That is not a valid link.' }
  }
  const host = url.hostname.toLowerCase()
  const parts = url.pathname.split('/').filter(Boolean)
  let id = null
  if (host === 'youtu.be') id = parts[0]
  else if (HOSTS.has(host)) {
    if (parts[0] === 'watch') id = url.searchParams.get('v')
    else if (['shorts', 'live', 'embed'].includes(parts[0])) id = parts[1]
  } else return { ok: false, error: 'Use a youtube.com or youtu.be link.' }
  if (!id || !ID.test(id)) return { ok: false, error: 'This link does not point to a single video. Copy the link from the video page.' }
  return { ok: true, videoId: id, url: `https://www.youtube.com/watch?v=${id}` }
}
