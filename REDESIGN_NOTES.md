# AWAAM SAATHI — Interface refresh

## Included
- New AWAAM SAATHI geometric logo used in the dashboard and sign-in screen.
- Matching SVG app icon.
- Premium midnight-navy, cyan and teal visual system with refreshed navigation, dashboard, assistant, service pages and responsive layouts.
- Repaired mojibake/encoding in the dashboard interface text.
- Replaced broken Urdu and Punjabi assistant welcome copy with valid UTF-8 text.
- Kept the language selector values aligned with `Language` in `translations.ts` (`English`, `اردو`, `Punjabi`).
- Preserved the Bill Saathi and Form Saathi workflows and AI/document/voice features.
- Removed Family Saathi from the frontend module model and visible translations.
- Updated app and API descriptions to list Bill Saathi and Form Saathi only.

## Validation
- Parsed all 13 TypeScript/TSX files with the TypeScript parser: no syntax errors.
- Checked CSS brace balance: passed.
- Searched frontend/backend source for the known mojibake markers and Family Saathi references: none found.
- A full Next.js production build could not be run in this packaging environment because dependencies were not installed; `npm ci` timed out. On your PC, run `npm ci` and then `npm run build` from the `frontend` folder.

## Run locally
1. Open a terminal in `frontend`.
2. Run `npm ci`.
3. Run `npm run dev` for development, or `npm run build` followed by `npm run start` for production.
