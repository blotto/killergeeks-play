# KillerGeeks Play (`play.killergeeks.com`)

Minimal dark-lab arcade gallery and zero-dependency subpath router for `play.killergeeks.com`.

## Mounted Games
- **`/quest/`** — **Prime Quest** ([blotto/prime-roguelike](https://github.com/blotto/prime-roguelike))

## Local Development
```bash
npm install
npm run gen:assets
npm run lint && npm run typecheck && npm test && npm run build
npm start
```

## Adding a New Game
1. Add the game's card metadata to `public/games.json` (and pre-render in `public/index.html`).
2. Add its `{ prefix: '/<slug>', upstream: '...' }` entry to `server/index.ts`.
