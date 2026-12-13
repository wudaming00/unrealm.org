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
