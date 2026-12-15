# EchoTrace

[![NexusBro QA Score](https://nexusbro.com/api/badge/echo-trace.com)](https://nexusbro.com/scores/echo-trace.com?source=badge&utm_source=score_badge&utm_medium=readme)

EchoTrace is a privacy-first self-recovery workspace for reconstructing your own digital history from information you provide and traceable public sources.

> Recover, reconstruct, and reclaim your lost online history — free, ethical, and transparent.

The existing public landing page and Supabase waitlist remain at `/`. Authenticated users receive a private dashboard at `/dashboard`.

## MVP features

- Supabase email/password signup, email verification, login, logout, reset, persistent sessions, and protected routes
- Required self-recovery consent with a versioned audit record
- Evidence-first reconstruction onboarding that begins with the verified signup email and keeps manual memories optional
- Provider-neutral local `.mbox` imports from Gmail via Google Takeout, Yahoo, Proton Mail, Apple Mail, Thunderbird, and other compatible exports; the Google Takeout `.zip` can be dropped in directly and is extracted on-device; raw mailbox content remains in the browser and only user-approved aggregate findings are saved
- Optional live Gmail connect (beta, Google OAuth testing mode only) that scans subject lines and senders directly from the browser to `gmail.googleapis.com`; the access token stays in memory for one scan and is never sent to EchoTrace's backend. Disabled unless `VITE_GOOGLE_CLIENT_ID` is configured; see [SETUP.md](SETUP.md)
- Local saved-logins `.csv` import from Chrome, Firefox, Edge, Safari, Bitwarden, 1Password, and LastPass; only the site and username are extracted, the password column is discarded during parsing and never stored or transmitted
- Private identifiers with clear separation between verified account email and unverified historical emails
- Timeline CRUD with exact, month/year, year-only, and unknown dates; search, filters, sorting, and two views
- User-reviewed possible matches with sources, retrieval dates, status controls, and deterministic confidence explanations
- Guided outbound public searches without uncontrolled scraping
- Private Supabase Storage archive with owner paths, validation, signed downloads, deletion, and event linking
- JSON and CSV data exports
- Individual deletion, delete-all application data, and a secure account-deletion Edge Function
- Plain-language privacy and terms drafts marked for legal review
- Idempotent database migration with owner-only Row Level Security
- Unit tests for guards, validation, email-history parsing, scoring, date conversion, deletion sequencing, migrations, export formatting, ownership assumptions, and files

## Safety boundary

EchoTrace is not a people-search, surveillance, background-check, stalking, or private-investigation product. It does not add facial recognition, location tracking, phone investigation, private-database access, automated scraping, paywall/CAPTCHA bypass, or paid APIs.

## Local development

```bash
npm ci
cp .env.example .env.local
npm run dev
```

Add only the public Supabase project URL and anonymous key to `.env.local`. Never use a service-role key in the frontend.

## Verification

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

See [SETUP.md](SETUP.md), [SECURITY.md](SECURITY.md), and [TESTING.md](TESTING.md) before deployment.

## Intentionally deferred

- Automatic discovery or scraping
- Data-broker or private-database integrations
- Social login
- Facial recognition, phone lookup, or location tracking
- Paid APIs and AI scoring
- Background processing and approved source APIs (the connector boundary is ready for later additions)
- Native `.pst`, `.eml`, and provider-specific archive formats (convert to `.mbox` before import)
- Legal approval of the MVP privacy and terms drafts
