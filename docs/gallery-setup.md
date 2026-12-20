# Personal gallery

Public route: `/gallery.html`. Owner route: `/gallery-admin.html`.
The title is “Life outside the code.” Albums: Family, Dogs, Little adventures, Everyday.
The homepage links to the gallery after About. Existing portrait is the static starter photo until the backend is connected.

## Activation still required

No Supabase project has been selected or modified. The connected organization is a work Pro organization and quoted a new project at $10/month. Await the user's personal/free-project vs paid-project choice and owner email. Never reuse work databases without authorization.

1. Select/create a dedicated Supabase project with the user's approved billing choice.
2. Apply `supabase/gallery-setup.sql` using a migration. Configure email/password auth, create the owner's account through the trusted Auth dashboard, and have the owner set a password. Do not commit passwords. Disable public signups.
3. Insert the confirmed owner's auth UUID into `public.gallery_owners` through trusted SQL. The singleton constraint permits only one owner. No client can modify this table. Do not authorize by user-editable metadata.
4. Set only the project URL and publishable API key in `assets/gallery-config.js`. Never place service-role/secret keys in static assets.
5. Test anonymous, unrelated authenticated user, and owner access for database AND Storage. Anonymous and unrelated users may read only published rows/files. Only the owner may upload, edit, publish or delete. Confirm private drafts cannot receive anonymous signed URLs. Run Supabase security advisors.
6. Sign in at `/gallery-admin.html`. Upload a test draft, verify it is absent from the public gallery, publish it, then unpublish and delete it. Verify errors and mobile behavior. Only then report the studio active.

## Behavior

Uploads are resized in the browser to a maximum 2048px dimension, re-encoded as JPG (removing source EXIF metadata), and stored as private drafts. Storage bucket is private with a 6 MB JPEG limit. Publishing exposes the row and allows 10-minute signed image URLs. Unpublishing stops new public requests, but already issued URLs may last 10 minutes and downloaded copies cannot be recalled. Delete removes the row first; if blob deletion fails the UI reports cleanup is needed in Storage.

The initial starter photo comes from an already public asset. Once connected, only database photos are displayed. To include the starter photo in the managed gallery, the owner can upload it from the studio. No fake family/dog photos have been added.

There are no public signup or owner self-enrollment endpoints. Authorization is enforced by RLS; hiding the admin link is not the security boundary. Frontend account checks are only for usability.

Dependencies are pinned in package.json/package-lock.json. Run `npm ci && npm run build:gallery` to regenerate the committed browser SDK. No external runtime SDK CDN is required.
