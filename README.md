# AWAAM SAATHI

AWAAM SAATHI is an AI-powered Pakistani public-assistance platform. The current frontend presents exactly two core services: **Bill Saathi** and **Form Saathi**.

## Project structure

- `frontend/` — Next.js 15 / React 19 application.
  - `/` — public product homepage.
  - `/login` — Supabase sign-in and account creation.
  - `/dashboard` — authenticated workspace, assistant, Bill Saathi and Form Saathi.
- `backend/` — FastAPI service for AI assistance, document analysis, saved bills, authentication support and text-to-speech.
- `supabase/migrations/` — database schema and row-level security migrations.
- `frontend/public/awaam-saathi-logo.png` — wordmark cropped from the supplied homepage reference image because a separate standalone logo file was not present in the supplied attachments.

## Requirements

- Node.js 22 or newer and npm.
- Python 3.10+ (Python 3.13 is suitable).
- Supabase project credentials.
- Gemini API key for AI features.
- Tavily API key for researched Form Saathi responses.
- Internet access for external AI/research and Edge TTS services.

## Local setup (Windows PowerShell)

### 1. Configure the backend

```powershell
Copy-Item .env.example .env
py -3.13 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r backend\requirements.txt
```

Edit `.env` and replace the placeholders with your own Supabase, Gemini and Tavily credentials. Never commit `.env`.

Start the API:

```powershell
python -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8002 --reload
```

Health check: `http://127.0.0.1:8002/health`.

### 2. Configure the frontend

Open a second terminal:

```powershell
cd frontend
Copy-Item .env.example .env.local
npm ci
npm run dev
```

Set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and `NEXT_PUBLIC_API_BASE_URL` in `frontend/.env.local`. If your Supabase project still shows a legacy anon key, its value can be assigned to `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Keep service-role keys and AI provider secrets on the backend only. Open `http://localhost:3000`.

### 3. Database

Apply the SQL migrations in `supabase/migrations/` to the Supabase project in filename order. Review the policies and project configuration before applying them to an existing production database.

## Production checks

```powershell
# frontend directory
npm run typecheck
npm run lint
npm run build
```

```powershell
# project root, with backend virtual environment activated
python -m pytest backend\tests -v
```

Configure production CORS origins and `NEXT_PUBLIC_API_BASE_URL` for the deployed frontend/API domains. Configure Supabase's allowed redirect URLs to include the deployed `/auth/callback` route.

## Current feature notes

- The public homepage links visitors to the authenticated workspace.
- The Bill Saathi service accepts PDF, JPEG, PNG and WebP documents up to 10 MB and sends them to the existing authenticated `/api/v1/ai/analyze-document` endpoint when the user explicitly starts analysis.
- Manual bill entry and saved-bill CRUD remain available. Manually entered summaries are not bill verification.
- Form Saathi includes a preparation checklist. Its AI conversation/researched guidance remains available through the assistant workspace; research requires the configured Tavily service and current official sources.
- Voice input depends on browser speech-recognition support. Text-to-speech depends on the backend Edge TTS package and internet access; Punjabi TTS may be unavailable as documented in `FIXES_AND_SETUP.md`.
- AI output is guidance, not an official government determination. Users should verify critical details with the relevant authority.

## Validation status for this delivery

- Backend automated tests: 24 passed in this environment.
- Frontend typecheck, lint and production build: not executed here because frontend dependencies were not installed in this environment. Run the commands above after `npm ci`.
- Live Supabase, Gemini, Tavily, document upload and TTS integration: require the user's configured credentials and running external services; not live-verified in this environment.
