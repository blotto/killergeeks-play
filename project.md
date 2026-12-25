# KillerGeeks Play (`play.killergeeks.com`)

## Product Scope
KillerGeeks Play is the game arcade gallery and unified subpath router for `play.killergeeks.com`, matching the dark minimal lab aesthetic of `www.killergeeks.com`.

## Architecture
- **Landing Gallery (`/`)**: Static HTML/CSS/JS (`public/index.html`, `public/styles.css`, `public/app.js`) hydrated from `public/games.json` so adding new browser games requires only a new catalog entry.
- **Zero-Dependency Subpath Reverse Proxy (`server/index.ts`)**: Pure Node 22 HTTP server mounting each game under its own subfolder (`/quest/*` → `prime-roguelike` Cloud Run service) while preserving query parameters, binary PNG streaming, `POST` leaderboard APIs, and `X-Forwarded-Host` / `X-Forwarded-Prefix` headers for accurate Open Graph previews.
- **Hosting**: Deployed on Google Cloud Run (`killergeeks-prime-studio`, `us-east1`) and mapped to `play.killergeeks.com` via GoDaddy `CNAME -> ghs.googlehosted.com.`.

## Mounted Games
| # | Game | Subfolder | Upstream Service |
| --- | --- | --- | --- |
| 01 | **Prime Quest** (Prime-Seeded Roguelike) | `/quest/` | `prime-roguelike` |
