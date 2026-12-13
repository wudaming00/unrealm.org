# Unrealm

Bilingual editorial site for an independent real-world exploration project. The authored HTML, styles, scripts and media are served unchanged through a small Sites Worker and its asset binding.

- `node build.mjs` writes eight static English/Chinese pages and SEO files into `public/`.
- `node check.mjs` verifies authored navigation, media, structured data and crawl metadata.
- The Sites `build-site.mjs` helper runs `npm run build`: generates and checks the public pages, builds the supplied Vinext artifact, then checks asset bindings and byte preservation.
- `npm start -- --port 4189` runs the built Worker locally. `scripts/prepare-asset-first-preview.mjs` prepares an explicit asset-first probe; run its generated Wrangler config on port 4191, then `node scripts/verify-worker.mjs`. Remove the generated probe from dist/server after use.
- `dist/server/` contains the generated Worker and Wrangler configuration. Authored assets in `dist/client/` use opaque names under an internal namespace, forcing normal public URLs through the Worker even when hosting selects assets first. The Worker restores original MIME types and handles page slashes/404 explicitly. `sites()` remains enabled in `vite.config.ts`.
- The Worker redirects only the exact former Sites hostname to `https://unrealm.org`, preserving the path and query. The initial status is 302 for production verification; changing it to 301 requires verifying both public hosts first.
- No React application or new client JavaScript is injected into the authored public pages.

Media boundaries are part of the content: actual in-engine captures, an in-engine ocean development study, and a separate offline purple urchin exterior asset study. The site does not claim a finished product, live weather, surveyed ecology or global coverage.

The public origin is configured at the top of `build.mjs`. `https://unrealm.org` is the verified public origin; its existing Sites binding and TLS certificate are active. Keep the same Site identity when publishing updates.

## Member studio

Run `node scripts/test-studio.mjs` under Node 22.22.2 or later. The test uses ephemeral keys, SQLite and an in-memory object store. Deploy schema migrations in order from `drizzle`. Supply the site's DB and BUCKET bindings and server secrets using the hosting environment. A local checkout does not contain customer submissions, signing credentials or production decryption keys.

The authenticated studio accepts a new animal or a revision of an existing version. The brief records the life stage, sex, form, reason, anatomy, requested pose or animation, and optional user texture. An image is converted to PNG in the browser and wrapped with a fresh key before object storage. Each user may queue three active jobs and ten requests per day. A separately operated production service signs its requests. Requests are asynchronous and depend on worker availability.

Owners preview the private result and decide whether to apply. The service checks the exact submitted version and the associated production assessment. Accepted versions and their event are recorded together in the library. A rejected submission may be referred to a different human reviewer. A collection entry does not automatically change these published pages. The public site is built from reviewed derivatives only. A browser receiving a display asset can retain a copy.

For a release, commit the source and encrypted display artifacts to the public repository, run the verification workflow, then package the matching commit with the Sites build helper. Keep all keys, customer orders, source models and production workspaces outside the checkout.

