# KillerGeeks Play — Repository Rules

- Follow the `killergeeks-project-playbook` skill for all changes.
- Keep `server/index.ts` strictly zero-runtime-dependency pure Node 22.
- Use feature branches and PRs for all changes after initial bootstrap; run `npm run lint && npm run typecheck && npm test && npm run build` before committing.
- Update `task.md` and `ACTIVITY_LOG.md` whenever completing a stage or mounting a new game.
