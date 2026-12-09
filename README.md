# ClipForge AI

Turn long videos into captioned 9:16 clips, running on your own computer.

## Run it

Needs Node.js 20+, Python 3.10+ and FFmpeg on PATH.

```bash
cd backend
pip install -r requirements.txt
pip install faster-whisper yt-dlp      # optional, see below
cd ../frontend
npm install && npm run build
cd ../backend
python run.py                          # open http://127.0.0.1:8000
```

For front-end development run `npm run dev` in `frontend` (port 5173, proxies `/api` to the backend).
Tests: `npm test` (frontend), `pytest backend/tests` (needs `pip install pytest`).

## What works

- Accounts (scrypt-hashed passwords, cookie sessions), dashboard, projects, templates, settings
- Upload of your own video (or YouTube link when `yt-dlp` is installed)
- Transcript from `faster-whisper`, or from an SRT/VTT file you supply
- Highlight scoring (rule-based, English phrases; not an AI language model)
- Face-aware 9:16 framing (OpenCV; speaker is guessed from mouth-area movement), blurred-background fallback
- Six caption styles with a live editor (font, size, colours, outline, shadow, position)
- Zoom on key words, loudness normalisation, fades, optional intro/outro text, MP4 export at 720p or 1080p

## Limits and not built yet

- Transcription and YouTube import were not testable in the build environment; they are untested code paths
- Exports can differ slightly from the browser preview (blur and glow effects are simplified)
- Great Vibes script font: add `GreatVibes-Regular.ttf` to `backend/app/assets/fonts` to use it in exports
- Transitions between clips, background music: coming soon
- Jobs run one at a time and are lost if the server restarts (marked failed, retry available)
- Only process videos you own or are authorised to use

SQLite is used; all SQL lives in `backend/app/db.py` so PostgreSQL can replace it later.
