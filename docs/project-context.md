# Personal blog context

## 2026-12-20 — photo gallery

Ava asked for a gallery for personal photos (family, dogs, hobbies, and everyday life), plus an owner-only upload page so she can maintain it without an assistant. Proposed title: **Life outside the code**. Keep the established pink-tinted cream palette and compact spacing.

Added public gallery and homepage invitation using the already-public strawberry-field portrait as the starter photo. Prepared photo studio for captions, albums, private drafts, publishing, unpublishing, and deletion. Backend activation is pending the user's project/billing choice and owner email; no backend project was created or modified. See gallery-setup.md for next steps.

Local PostgreSQL-compatible RLS tests passed for owner, anonymous visitor, and unrelated authenticated user. Live desktop browser checks passed for gallery rendering, album filtering, opening the photo viewer, closing with Escape, restoring focus, and the disabled studio setup state. Automated mobile/browser tests are included but could not run because this environment's Chromium executable is missing and its download was blocked. Do not describe the upload workflow as live until account setup and live end-to-end tests are complete.
