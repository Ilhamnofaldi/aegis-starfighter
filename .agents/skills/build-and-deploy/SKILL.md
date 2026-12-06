---
name: build-and-deploy
description: >-
  Build, verify, deploy to Cloudflare Workers + D1, and push AEGIS STARFIGHTER 3D
  to GitHub. Use whenever the user asks to deploy, publish, update live, or
  after implementing new features or fixes in this repository.
---

# Build, Verify & Deploy Workflow

## Prerequisites
- `scripts/build.mjs` bundles `src/main.js` + `src/styles/main.css` + `index.html` + `public/assets/*` into `dist/` using `esbuild` (avoids Vite's `#` path issue in `Game#1`).
- `wrangler.jsonc` targets Worker `aegis-starfigter` with `ASSETS` (`./dist`) and D1 binding `DB` (`aegis-starfigter-db`).

## Steps

1. **Build Production Bundle**
   ```powershell
   npm run build
   ```
   Verify `dist/bundle.js`, `dist/bundle.css`, `dist/index.html`, and `dist/assets/` are generated cleanly.

2. **Database Schema Sync (Only if `schema.sql` changed)**
   ```powershell
   npx --yes wrangler d1 execute aegis-starfigter-db --remote --file=schema.sql
   ```

3. **Local / Browser Verification (When UI or 3D meshes changed)**
   - Ensure dev server is running (`npm run dev` on `http://localhost:5173`) or test `dist/`.
   - Capture or inspect headless Chrome (`1280x720` desktop and `520x844` / `390x844` mobile) with SwiftShader WebGL to confirm zero runtime JS errors and clean responsive layout.

4. **Deploy to Cloudflare Workers**
   ```powershell
   npx --yes wrangler deploy
   ```
   Confirm live URL `https://aegis-starfigter.ext-ompe.workers.dev` and `/stats` return `200 OK`.

5. **Commit & Push to GitHub**
   ```powershell
   git status
   git add .
   git commit -m "<descriptive message>"
   git push origin main
   ```
