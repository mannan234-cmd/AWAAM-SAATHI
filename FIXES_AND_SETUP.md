# AWAAM SAATHI — repaired project handoff

## Repairs included

- Restored `frontend/app/Dashboard.tsx` from the clean `Dashboard.tsx.bak` backup, recovering the Urdu and Punjabi language key and all original readable translations.
- Preserved the existing Bill Saathi, Form Saathi, Family Saathi, saved-bill, AI chat, and document-analysis code from that clean backup.
- Re-integrated Edge TTS playback in the dashboard.
- Added cancellation for in-progress voice requests and proper audio URL cleanup when playback stops, finishes, fails, or the component unmounts.
- Kept the backend TTS endpoint authenticated.
- Made the `edge-tts` import lazy so the API can still start and its non-TTS routes can be tested if the optional TTS package is not installed. The endpoint returns a clear 503 message if the package is missing.
- Added TTS tests for Markdown cleanup, language validation, Punjabi-unavailable handling, and audio streaming.
- Preserved `frontend/app/translations.ts` and the existing Supabase migrations.

## Voice support note

- Urdu uses `ur-PK-AsadNeural`.
- English uses `en-US-BrianNeural`.
- A Pakistani Punjabi neural voice was not available in the voice list checked for this project. Punjabi playback therefore returns a clear message instead of silently using an inaccurate Urdu or Hindi voice.
- Edge TTS requires an internet connection.

## Verification

- Backend tests: **24 passed**.
- Python backend compilation: passed.
- TypeScript syntax check: **12 files parsed, 0 syntax diagnostics**.
- Full TypeScript typecheck and Next.js production build: **not verified**. Package installation could not complete because the npm registry was unreachable/reliable package downloads were unavailable in the build environment. Run the commands below on your Windows machine after dependencies install.

## Windows setup

Keep your existing private environment files safe. This ZIP does not include your `.env` or `frontend/.env.local` secrets.

### Backend

```powershell
cd path\to\AWAAM-SAATHI-CORRECTED
py -3.13 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r backend\requirements.txt
python -m pytest backend\tests -v
python -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8002 --reload
```

### Frontend

Open a second PowerShell window:

```powershell
cd path\to\AWAAM-SAATHI-CORRECTED\frontend
npm ci
npm run typecheck
npm run build
npm run dev
```

Make sure `frontend/.env.local` has your own Supabase URL and public publishable key (or your legacy anon key value assigned to the publishable-key variable), and `NEXT_PUBLIC_API_BASE_URL=http://127.0.0.1:8002`. Keep Gemini and Tavily secrets in the backend environment only.

Do not overwrite your existing environment files with examples.
