# Task Checklist — KillerGeeks Play

- [x] Stage 0: Create public repo `blotto/killergeeks-play` and bootstrap playbook docs (`project.md`, `task.md`, `ACTIVITY_LOG.md`, `AGENTS.md`)
- [x] Stage 1: Build KillerGeeks-styled gallery landing page (`public/index.html`, `public/styles.css`, `public/app.js`, `public/games.json`) featuring Game `01` **Prime Quest** (`/quest/`) + seasonal edition links
- [x] Stage 2: Build zero-dependency Node 22 reverse proxy (`server/index.ts`) mounting `/quest` → `prime-roguelike` with canonical `/quest/` redirect, `X-Forwarded-Prefix`, and `/api/health`
- [x] Stage 3: Generate full favicon pack & `1200×630` PNG OG card, add Vitest integration tests (`tests/server.test.ts`), `Dockerfile`, and GitHub Actions CI
- [/] Stage 4: Deploy `killergeeks-play` to Cloud Run (`us-east1`), map `play.killergeeks.com`, and verify `/quest/` live

## Future Considerations / Backlog
- Mount **Factor-Monster Card Battler** under `/battler/`
- Mount **Prime Galaxy DJ** under `/dj/`
- Add a shared "Daily Challenge" strip across all arcade titles
