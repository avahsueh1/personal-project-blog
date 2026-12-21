# Personal gallery

Public route: `/gallery.html`. Owner route: `/gallery-admin.html`.
The title is “Life outside the code.” Albums: Family, Dogs, Little adventures, Everyday.
The homepage links to the gallery after About. The public page opens on the pinboard and also offers Grid and Filmstrip views. Uploads and caption editing belong to the private studio.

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

The featured photos, videos and covers are static public assets in `assets/gallery/`. Their captions and order are in `featured` in `assets/gallery.js`. The studio manages additional photos only. Published studio photos follow the featured entries and enable album filters. Removing a featured item from the site requires removing its entry and deployed media files.

Pinboard, Grid and Filmstrip show entries without a `trip`, plus published studio photos. Entries with a `trip` appear exclusively in Travel (`/gallery.html#travel`). Give each destination a name and a `point` in [latitude, longitude] order in `assets/gallery.js`. Use the same object for every entry on that trip, as in `trip: philippines`. The first image is the pin cover. Opening it limits the viewer to that trip. Studio categories alone do not put an item on the map.

The Philippines and Costa Rica use country-level pins. The Costa Rica trip includes three photos from `Photos-1-001 (2).zip` with no embedded GPS tags. Nairobi and Seattle use city-level pins. The Seattle trip includes 11 JPEGs and one Live Photo from `Photos-1-001.zip`. Its paired still and short muted clip share one spot in the viewer. Trip objects use `pin` to look up print positions in `assets/travel.js`. Check marker spacing at phone and desktop widths when adding destinations.

The three Africa photos from `Photos-1-001 (1).zip` have no embedded GPS tags. Their shared map marker represents the continent. Keep them separate from the Nairobi clip.

The Western US cover opens Seattle, two California stops and Grand Teton National Park in Wyoming. The ten JPEGs from `Photos-1-001 (8).zip` had capture times but no GPS tags or place names. Ava confirmed San Francisco for the first five and Point Lobos for the last five. The Wyoming panorama was identified by matching the peaks in adjacent photos. Its marker represents the park. The Bahamas album groups four photos from the same day around Nassau.

The 45 photos from `Photos-1-001 (4).zip` use two regional covers. Europe opens Iceland, London and Paris. The Middle East opens Egypt, Jordan and Galilee. Each stop has its own viewer. The optional fourth field on an album entry gives a more specific place for the caption.

The grouping follows the capture sequence, landmarks and the owner's confirmation of the first five stops. One GPS tag conflicted with the surrounding camel photos and was excluded. The Dead Sea photos are grouped with Jordan. The Galilee stop includes Nazareth and Mount Tabor. The hill and rooftop views have broader labels because the exact viewpoints are uncertain.

Only include location information in the public gallery metadata. Use place labels and approximate map points. Leave capture dates, device details and camera settings out of the gallery.

There are no public signup or owner self-enrollment endpoints. Authorization is enforced by RLS; hiding the admin link is not the security boundary. Frontend account checks are only for usability.

Dependencies are pinned in package.json/package-lock.json. Run `npm ci && npm run build:gallery` to regenerate the committed browser SDK. No external runtime SDK CDN is required.
