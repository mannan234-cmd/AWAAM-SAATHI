# AWAAM SAATHI — Evidence-Based Technical Audit

Audit target: `AWAAM-SAATHI-REDESIGNED.zip` uploaded for this review  
Comparison target: `AWAAM-SAATHI-SOURCE.zip`  
Audit date: 20 December 2026

## A. Overall assessment

The redesigned archive contains the full application source tree: Next.js frontend, FastAPI backend, Supabase migrations, environment templates, setup documentation and backend tests. It is not merely a static homepage. The backend automated suite was executed and passed (24 tests).

The application is **partially ready**, not production-ready. The frontend production build, lint and typecheck could not be completed because `npm ci` timed out and left an incomplete dependency tree. Live Supabase, Gemini, Tavily, document-storage and TTS integrations were not tested because no live credentials/services were supplied. Browser and responsive testing were not performed.

One concrete setup defect was identified and corrected in this audited copy: the frontend code reads `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, while the frontend `.env.example` previously documented `NEXT_PUBLIC_SUPABASE_ANON_KEY`. The example and setup documentation now use the variable name expected by the code. A legacy Supabase anon key value can still be assigned to that variable if that is what the project provides.

## B. Feature verification

| Feature | Status | Evidence | Issue / limitation |
|---|---|---|---|
| Project structure | PASS | Both ZIPs extracted successfully. Redesigned ZIP contains frontend, backend, migrations, tests, assets and documentation. | No browser execution performed. |
| Finalized logo | PARTIAL | Redesigned frontend references `frontend/public/awaam-saathi-logo.png` (296×96 RGBA) in homepage, login and dashboard. | Original archive contains no standalone logo master. Current image is a crop from the supplied screenshot; exact approved artwork/colors/proportions cannot be independently authenticated. |
| Homepage | PARTIAL | `frontend/app/page.tsx` contains navigation, hero, two service cards, assistant introduction, how-it-works, about, trust and footer. | English-only; language selector is a static span, not a working control. Privacy/terms pages and contact details are not linked/implemented. CTA links route to login, not directly to the selected service. No rendered browser inspection. |
| Two core services | PASS (source-level) | Dashboard module type and module list expose only `overview`, `bill`, and `form`; homepage has Bill Saathi and Form Saathi cards. | Old translation dictionary contains some unused household-budget strings; no Family Saathi navigation/module is exposed. |
| Bill Saathi | PARTIAL | Dedicated dashboard module supports file selection, explicit AI analysis request, manual entry, saved-bill CRUD and backend `/api/v1/ai/analyze-document`. Backend validates MIME type/size, invokes Gemini, and persists analysis/document/bill data via Supabase REST/Storage. | Live upload, Gemini, storage and database operations not tested. Manual entry summary is user-entered data, not bill verification. |
| Form Saathi | PARTIAL | Assistant mode selects Form Saathi researched Q&A; backend uses `generate_researched_response`. Document upload has a Form branch that analyzes visible form content and saves a checklist. | Dedicated Form page is a general local checklist, not a dedicated scheme-specific researched Q&A screen. Research/source accuracy and live Tavily/Gemini calls not tested. |
| AI assistant | PARTIAL | `frontend/app/Dashboard.tsx` sends authenticated requests to `/api/v1/ai/generate` and `/api/v1/ai/analyze-document`; response rendering uses ReactMarkdown. | Live AI endpoint and conversation persistence were not tested. Chat history is client component state and is not shown to persist across sessions. |
| Authentication | PARTIAL | Supabase SSR client, middleware, login/sign-up, callback and protected dashboard route exist. Backend validates bearer tokens against Supabase `/auth/v1/user`. | Live auth was not tested. Corrected frontend env variable name in this audited copy; users must configure it. |
| Database / RLS | PARTIAL | Three Supabase SQL migrations define schema, policies and private document bucket rules. Backend uses caller JWT for REST/Storage calls. | Migrations were inspected but not applied to a live Supabase project; RLS behavior and schema compatibility not live-tested. |
| Voice input | PARTIAL | Dashboard uses browser SpeechRecognition API with error handling. | Depends on browser support and microphone permission; not browser-tested. |
| Text-to-speech | PARTIAL | Authenticated `/api/v1/tts/synthesize` endpoint uses Edge TTS; tests cover TTS helpers and errors. | Live Edge TTS/network/audio playback not tested. Backend explicitly returns unavailable for Punjabi TTS. |
| English | PARTIAL | English is the default dashboard language and homepage copy is English. | Homepage only. Browser rendering not tested. |
| Urdu RTL | PARTIAL | Dashboard translation wrapper sets `lang="ur"` and `dir="rtl"` for Urdu; Urdu dictionary exists. | Coverage is dictionary-driven and not complete across the public homepage; no visual RTL test. |
| Punjabi | PARTIAL | Punjabi dictionary exists; translations are in Shahmukhi script and wrapper uses RTL. | No browser/layout verification. TTS is unavailable. |
| Responsive design | NOT TESTED | Responsive CSS rules are present in `frontend/app/globals.css`. | No real desktop/tablet/mobile browser session or viewport screenshots were available. |
| Frontend typecheck | FAIL (environment) | `npm run typecheck` executed. | Failed because npm install timed out and the incomplete `node_modules` tree lacked type definitions (`debug`, `node`, `react`, etc.). This is not evidence of a source-code type error. |
| Frontend lint | FAIL (environment) | `npm run lint` executed. | `eslint: not found` because dependencies were not installed completely. |
| Frontend production build | FAIL (environment) | `npm run build` executed. | `next: not found` because dependencies were not installed completely. |
| Backend tests | PASS | `python -m pytest backend/tests -q` | 24 passed in 1.06 seconds. |
| Backend syntax | PASS | Backend tests imported the app and modules successfully; compilation is also covered by Python import during tests. | No production deployment boot with real environment variables. |
| Deployment readiness | PARTIAL | README, root and frontend `.env.example`, CORS and run commands are present. | Frontend build, live services, production CORS, deployed redirects, and browser checks remain outstanding. |

## C. Critical issues / blockers

1. **Frontend dependency installation/build not verified.** `npm ci --ignore-scripts` exceeded the execution timeout. The subsequent typecheck, lint and build commands failed because dependencies were incomplete. Do not deploy until a clean `npm ci`, typecheck, lint and build succeed locally or in CI.
2. **Live Supabase configuration and integration not verified.** The frontend variable mismatch has been corrected in this audited copy, but actual project URL/key, Auth redirect URLs, SQL migrations, RLS, Storage bucket and user-scoped persistence must still be tested in the user's Supabase project.
3. **Approved logo master not available for verification.** The archive only contains a 296×96 crop extracted from the screenshot. Replace it with the original standalone approved PNG/SVG when supplied; do not treat the crop as proof of final-logo fidelity.

## D. Major improvements required

| File / area | Exact issue | Why it matters | Recommended correction |
|---|---|---|---|
| `frontend/app/page.tsx` | Language control is rendered as static `◎ English`; public page has no language state/translation. | Visitors cannot switch the public homepage to Urdu/Punjabi. | Implement a real language selector and localized content with correct script/direction. |
| `frontend/app/page.tsx` and `frontend/app/login/page.tsx` | Service CTAs send all users to `/login`; after login, dashboard starts at overview. | The selected service intent is lost. | Preserve a validated `next`/service intent through login and redirect to the chosen dashboard module. |
| `frontend/app/Dashboard.tsx` Form module | Dedicated Form Saathi page only shows category-based static preparation checklists. | It does not itself expose scheme research, source citations, eligibility Q&A or application guidance. | Add a dedicated researched Form Saathi question workflow with source links, while retaining the existing checklist. |
| `frontend/app/page.tsx` footer | No actual Privacy Policy or Terms pages/links; trust copy refers to privacy information. | Users lack a clear place to review data/document handling terms. | Add accurate privacy and terms pages based on actual retention, storage and provider behavior. |
| `frontend/app/translations.ts` and `TranslateTree` | Translation is exact-string dictionary substitution and does not localize the public landing page. | New/changed strings can silently remain English; mixed direction can be difficult to audit. | Use explicit message dictionaries for public and dashboard routes and run untranslated-string checks. |
| `frontend/app/layout.tsx` | Root document language remains `en`; language is set only on a nested dashboard wrapper. | Assistive technology and browser language behavior may not match the selected language on all routes. | Set document `lang`/`dir` from route-level locale state or a locale-aware layout. |
| `backend/app/routers/ai.py` and `backend/app/services/ai_cases.py` | Document analysis and Supabase Storage/DB are chained across multiple writes. Form case can remain partially saved if document metadata/checklist persistence fails. | Partial failures can leave orphaned records or files. | Add compensating cleanup/retry logic or transactional RPC for related persistence operations. |
| `backend/app/core/config.py` | `max_upload_size_mb` is configurable, but the document route uses a hard-coded 10 MB limit. | Changing the setting does not change the actual upload limit. | Use `settings.max_upload_size_mb` consistently in request validation. |
| `backend/app/routers/bills.py` | `extract_token()` assumes a valid header format. | Malformed authorization may produce an unhelpful server error if called outside expected dependency flow. | Reuse a shared validated bearer-token parser. |
| `frontend/app/page.tsx` | Public page uses CSS-generated bot illustration and static preview content. | The preview is illustrative, not a live assistant; visitors should not mistake it for an interactive chat. | Keep the preview explicitly illustrative or make its CTA open the real assistant after authentication. |

## E. Actual test results

Commands executed:

```bash
python -m pytest backend/tests -q
# 24 passed in 1.06s
```

```bash
npm ci --ignore-scripts
# Timed out before completing dependency installation
```

```bash
npm run typecheck
# Failed: missing type definition packages in incomplete node_modules
```

```bash
npm run lint
# Failed: eslint: not found
```

```bash
npm run build
# Failed: next: not found
```

ZIP extraction succeeded for both uploaded archives. The redesigned archive was inspected for included `.env`, `node_modules`, `.next`, virtual environments, `__pycache__` and `.git` paths; none were included in the archive.

Not performed: browser visual QA, responsive viewport testing, live authentication, live AI, real document upload, database/RLS operations, TTS playback or production deployment.

## F. Production readiness decision

**PARTIALLY READY — NOT PRODUCTION-READY.**

The source tree is complete enough for continued development and the backend automated suite passes. The public homepage and two-service navigation are implemented. However, frontend dependency/build verification, live external-service integration, actual logo-master verification, complete public multilingual UX and browser-based responsive/accessibility checks remain outstanding.

The audited ZIP fixes the frontend Supabase environment-variable documentation mismatch. It does not claim that live Supabase or any external service is now configured or working.
