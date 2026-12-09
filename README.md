# Together — shared wedding lists

Shared wedding tabs are publicly readable and editable. No account, sign-in, or approval is needed, including the guest list and audio uploads. Existing accounts remain stored; account administration endpoints still require the owner.

- **To-do list:** add, complete, edit, and delete tasks.
- **Sangeet:** names, songs, Spotify links, search, and drag-and-drop ordering.
- **Links / Reels to make:** links by event, plus custom tag filters for reels.
- **Song list:** Hindi, Marathi, and Bhojpuri filters.
- **Guest list:** shared names and companion counts, visible to everyone.
- **Audio:** upload MP3, WAV, M4A, or OGG up to 4 MiB per performance, with play/pause controls. Files live in MongoDB separately from the notebook. For a larger MP3, export at a lower bitrate (e.g. 256 kbps).
- Changes sync between devices. Concurrent edits still receive conflict checks.

Public editing is the default. Set `PUBLIC_EDITING=false` on the server to restore the legacy permission mode if needed. To run its browser regression use `PLAYWRIGHT_CHROME=1 npm run test:browser`; for public mode use `TEST_PUBLIC_EDITING=1 PLAYWRIGHT_CHROME=1 npm run test:browser`.

Future sections use the same tab navigation in `components/SectionTabs.js`.

## Run locally

Requires Node.js 22.13 or newer.

```sh
npm install
npm run setup:key
npm run dev
```

Put these in `.env.local` (never commit it):

```dotenv
MONGODB_URI=mongodb+srv://devwithsmile:<db_password>@cluster0.u0ld7hk.mongodb.net/
MONGO_PASSWORD=your-private-password
MONGODB_DATABASE=our_notes
```

The server replaces `<db_password>` with the URL-encoded `MONGO_PASSWORD` at runtime. The password is never sent to the browser. For isolated local JSON development, set `NOTES_FILE=./data/notes.json` instead.

Open **http://localhost:3000**. A new empty database shows **Set up list**; create the owner account using your private `SETUP_TOKEN`.

## Deploy to Vercel

Set `MONGODB_URI`, sensitive `MONGO_PASSWORD`, `MONGODB_DATABASE=our_notes`, and private `SETUP_TOKEN` in the production environment. Ensure Atlas network access permits the deployment’s outbound connections. Deploy as a Next.js project.

For previews, configure separate variables with `MONGODB_DATABASE=our_notes_preview`. Never point previews or browser tests at the production database. Do not set `NOTES_FILE` on Vercel.

Hosted requests use MongoDB exclusively. Missing credentials or a connection failure returns an error; the app never falls back to Blob or ephemeral local files. Legacy Blob credentials may be retained for recovering old data, but are not used by the hosted app.

MongoDB clients reuse a small connection pool across warm invocations. Data is read fresh for authorization, and saves use atomic revision checks to preserve concurrent changes. The small shared notebook remains limited to 4 MiB.

## Import existing data

The migration does not delete or modify the old Blob store. If Blob is suspended, its data cannot be imported until an export is available. Do not assume an empty MongoDB database contains your old accounts or lists.

To import a private JSON export into an **empty** MongoDB notebook:

```sh
npm run storage:upload -- /path/to/private-export.json
```

This preserves all accounts, approvals, tasks, Sangeet entries, songs, links, and guests. Existing passwords continue working; sessions are cleared. An existing destination notebook is never overwritten. Keep exports private.

## Legacy private mode: password recovery and access requests

These controls appear only when `PUBLIC_EDITING=false`. They are hidden in the default public mode.

- **Owner:** **Sign in → Forgot password?**, enter the server’s `SETUP_TOKEN`, and choose a new password. Previous sessions are signed out.
- **Other users:** **Manage access → Reset password**, then share the new password privately. Editing permissions stay the same.
- **Requests:** **Approve** or **Deny** in **Manage access**. Denied users retain public read access, but cannot see the guest list.
- Reset attempts are rate limited. Missing or short setup tokens disable owner recovery.

## Checks

```sh
npm test
npm run build
PLAYWRIGHT_CHROME=1 npm run test:browser
npm run storage:check
```

Browser tests use temporary local data. The MongoDB check uses a uniquely named temporary collection, checks real reads/writes and permissions, then removes that collection. It never writes to the shared production notebook.
